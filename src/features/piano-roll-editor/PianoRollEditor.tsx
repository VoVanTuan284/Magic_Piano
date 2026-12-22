"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Hand, Redo2, Trash2, Undo2 } from "lucide-react";
import type { Finger, ScoreNote } from "@/types/music";
import { createNoteId, isBlackKey, midiToNoteName } from "@/lib/musicMath";
import { useStudioStore } from "@/stores/useStudioStore";
import { audioEngine } from "@/features/waterfall-player/audioEngine";

type SnapDiv = 1 | 2 | 4; // 1 = quarter, 2 = eighth, 4 = sixteenth
type DragMode = "move" | "resize";

const PIANO_KEY_WIDTH = 48;
const ROW_H = 16;
const PX_PER_BEAT = 68;
const MIN_PITCH = 36; // C2
const MAX_PITCH = 84; // C6
const RESIZE_HANDLE_PX = 8;

/**
 * Interactive Canvas 2D Piano Roll Editor synced with `PianoScore`.
 * Supports drag-and-drop move (pitch/time), edge resize (duration),
 * snap-to-grid, Shift multi-select, hand/finger edit, add (double-click), delete, and Undo/Redo.
 */
export const PianoRollEditor: React.FC = () => {
  const score = useStudioStore((s) => s.score);
  const canUndo = useStudioStore((s) => s.past.length > 0);
  const canRedo = useStudioStore((s) => s.future.length > 0);
  const applyScoreEdit = useStudioStore((s) => s.applyScoreEdit);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [snapDiv, setSnapDiv] = useState<SnapDiv>(2); // 1/8 note default
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewNotes, setPreviewNotes] = useState<ScoreNote[] | null>(null);

  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    baseNotes: ScoreNote[];
    activeIds: Set<string>;
    moved: boolean;
  } | null>(null);

  const ppq = score.ppq || 480;
  const snapTicks = Math.round(ppq / snapDiv);

  const totalBeats = useMemo(() => {
    const maxTick = (previewNotes ?? score.notes).reduce(
      (m, n) => Math.max(m, n.startTick + n.durationTick),
      ppq * 16
    );
    return Math.ceil(maxTick / ppq) + 4;
  }, [previewNotes, score.notes, ppq]);

  const canvasW = PIANO_KEY_WIDTH + totalBeats * PX_PER_BEAT;
  const totalRows = MAX_PITCH - MIN_PITCH + 1;
  const canvasH = totalRows * ROW_H;

  const snapTick = useCallback(
    (tick: number) => Math.max(0, Math.round(tick / snapTicks) * snapTicks),
    [snapTicks]
  );

  const tickToX = useCallback(
    (tick: number) => PIANO_KEY_WIDTH + (tick / ppq) * PX_PER_BEAT,
    [ppq]
  );

  const xToTick = useCallback(
    (x: number) => ((x - PIANO_KEY_WIDTH) / PX_PER_BEAT) * ppq,
    [ppq]
  );

  const pitchToY = useCallback(
    (pitch: number) => (MAX_PITCH - pitch) * ROW_H,
    []
  );

  const yToPitch = useCallback(
    (y: number) => Math.max(MIN_PITCH, Math.min(MAX_PITCH, MAX_PITCH - Math.floor(y / ROW_H))),
    []
  );

  // Draw Piano Roll Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(canvasW * dpr);
    canvas.height = Math.floor(canvasH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background rows
    for (let p = MAX_PITCH; p >= MIN_PITCH; p--) {
      const y = pitchToY(p);
      ctx.fillStyle = isBlackKey(p) ? "#111115" : "#18181d";
      ctx.fillRect(PIANO_KEY_WIDTH, y, canvasW - PIANO_KEY_WIDTH, ROW_H);
      ctx.strokeStyle = "rgba(255,255,255,0.04)";
      ctx.beginPath();
      ctx.moveTo(PIANO_KEY_WIDTH, y + ROW_H);
      ctx.lineTo(canvasW, y + ROW_H);
      ctx.stroke();
    }

    // Vertical grid lines
    const beatsPerBar = score.timeSignatures[0]?.numerator ?? 4;
    for (let b = 0; b <= totalBeats; b++) {
      const x = PIANO_KEY_WIDTH + b * PX_PER_BEAT;
      const isBar = b % beatsPerBar === 0;
      ctx.strokeStyle = isBar
        ? "rgba(255,255,255,0.18)"
        : "rgba(255,255,255,0.07)";
      ctx.lineWidth = isBar ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvasH);
      ctx.stroke();

      // Subdivision lines
      if (snapDiv > 1) {
        ctx.strokeStyle = "rgba(255,255,255,0.025)";
        ctx.lineWidth = 1;
        for (let s = 1; s < snapDiv; s++) {
          const sx = x + (s / snapDiv) * PX_PER_BEAT;
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, canvasH);
          ctx.stroke();
        }
      }
    }

    // Notes
    const notesToDraw = previewNotes ?? score.notes;
    for (const n of notesToDraw) {
      if (n.pitch < MIN_PITCH || n.pitch > MAX_PITCH) continue;
      const x = tickToX(n.startTick);
      const w = Math.max(8, (n.durationTick / ppq) * PX_PER_BEAT - 1);
      const y = pitchToY(n.pitch) + 1;
      const h = ROW_H - 2;
      const isSelected = selectedIds.has(n.id);

      ctx.fillStyle = n.hand === "right" ? "#3b82f6" : "#22c55e";
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 3);
      ctx.fill();

      if (isSelected) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Subtle right resize handle bar
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(x + w - 3, y + 2, 2, h - 4);

      if (n.finger && w >= 16) {
        ctx.fillStyle = "#09090b";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(String(n.finger), x + 4, y + h / 2);
      }
    }

    // Left pitch ruler keys
    for (let p = MAX_PITCH; p >= MIN_PITCH; p--) {
      const y = pitchToY(p);
      const black = isBlackKey(p);
      ctx.fillStyle = black ? "#27272a" : "#e4e4e7";
      ctx.fillRect(0, y, PIANO_KEY_WIDTH - 1, ROW_H - 1);

      if (p % 12 === 0 || !black) {
        ctx.fillStyle = black ? "#a1a1aa" : "#18181b";
        ctx.font = p % 12 === 0 ? "bold 10px sans-serif" : "9px sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(midiToNoteName(p), PIANO_KEY_WIDTH - 6, y + ROW_H / 2);
      }
    }
  }, [
    canvasW,
    canvasH,
    score.notes,
    score.timeSignatures,
    previewNotes,
    selectedIds,
    totalBeats,
    snapDiv,
    ppq,
    tickToX,
    pitchToY,
  ]);

  // Center scroll vertically around C4 (MIDI 60) once on mount
  useEffect(() => {
    if (scrollRef.current) {
      const targetY = pitchToY(66);
      scrollRef.current.scrollTop = Math.max(0, targetY - 120);
    }
  }, [pitchToY]);

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const hitTestNote = (x: number, y: number): { note: ScoreNote; mode: DragMode } | null => {
    const list = previewNotes ?? score.notes;
    for (let i = list.length - 1; i >= 0; i--) {
      const n = list[i];
      const nx = tickToX(n.startTick);
      const nw = Math.max(8, (n.durationTick / ppq) * PX_PER_BEAT - 1);
      const ny = pitchToY(n.pitch);
      if (x >= nx && x <= nx + nw && y >= ny && y <= ny + ROW_H) {
        const mode: DragMode = x >= nx + nw - RESIZE_HANDLE_PX ? "resize" : "move";
        return { note: n, mode };
      }
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getLocalCoords(e);
    if (x < PIANO_KEY_WIDTH) {
      const pitch = yToPitch(y);
      audioEngine.playNote(pitch, 0.45, 90);
      return;
    }

    const hit = hitTestNote(x, y);
    if (!hit) {
      if (!e.shiftKey) setSelectedIds(new Set());
      return;
    }

    audioEngine.playNote(hit.note.pitch, 0.35, 80);

    let nextSelected: Set<string>;
    if (e.shiftKey) {
      nextSelected = new Set(selectedIds);
      if (nextSelected.has(hit.note.id)) nextSelected.delete(hit.note.id);
      else nextSelected.add(hit.note.id);
    } else if (selectedIds.has(hit.note.id)) {
      nextSelected = new Set(selectedIds);
    } else {
      nextSelected = new Set([hit.note.id]);
    }
    setSelectedIds(nextSelected);

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode: hit.mode,
      startX: x,
      startY: y,
      baseNotes: score.notes.map((n) => ({ ...n })),
      activeIds: nextSelected,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { x, y } = getLocalCoords(e);
    const dx = x - drag.startX;
    const dy = y - drag.startY;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2 && !drag.moved) return;
    drag.moved = true;

    const deltaTickRaw = (dx / PX_PER_BEAT) * ppq;
    const deltaTick = Math.round(deltaTickRaw / snapTicks) * snapTicks;
    const deltaPitch = -Math.round(dy / ROW_H);

    const updated = drag.baseNotes.map((n) => {
      if (!drag.activeIds.has(n.id)) return n;
      if (drag.mode === "move") {
        return {
          ...n,
          startTick: Math.max(0, n.startTick + deltaTick),
          pitch: Math.max(MIN_PITCH, Math.min(MAX_PITCH, n.pitch + deltaPitch)),
        };
      }
      return {
        ...n,
        durationTick: Math.max(snapTicks, n.durationTick + deltaTick),
      };
    });

    setPreviewNotes(updated);
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (drag.moved && previewNotes) {
      applyScoreEdit({ ...score, notes: previewNotes });
    }
    setPreviewNotes(null);
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = getLocalCoords(e);
    if (x < PIANO_KEY_WIDTH) return;
    if (hitTestNote(x, y)) return;

    const startTick = snapTick(xToTick(x));
    const pitch = yToPitch(y);
    const newNote: ScoreNote = {
      id: createNoteId("ed"),
      pitch,
      startTick,
      durationTick: snapTicks,
      startTime: 0,
      duration: 0,
      measureIndex: 0,
      voice: pitch >= 60 ? 1 : 2,
      velocity: 84,
      hand: pitch >= 60 ? "right" : "left",
    };
    audioEngine.playNote(pitch, 0.35, 84);
    applyScoreEdit({ ...score, notes: [...score.notes, newNote] });
    setSelectedIds(new Set([newNote.id]));
  };

  const deleteSelected = () => {
    if (selectedIds.size === 0) return;
    applyScoreEdit({
      ...score,
      notes: score.notes.filter((n) => !selectedIds.has(n.id)),
    });
    setSelectedIds(new Set());
  };

  const toggleHandSelected = () => {
    if (selectedIds.size === 0) return;
    applyScoreEdit({
      ...score,
      notes: score.notes.map((n) =>
        selectedIds.has(n.id)
          ? {
              ...n,
              hand: n.hand === "right" ? "left" : "right",
              voice: n.hand === "right" ? 2 : 1,
            }
          : n
      ),
    });
  };

  const setFingerSelected = (finger: Finger | undefined) => {
    if (selectedIds.size === 0) return;
    applyScoreEdit({
      ...score,
      notes: score.notes.map((n) =>
        selectedIds.has(n.id) ? { ...n, finger } : n
      ),
    });
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
      {/* Piano Roll Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-zinc-200">Piano Roll (Kéo thả)</span>
          <span className="text-zinc-600">|</span>
          <label className="flex items-center gap-1.5 text-zinc-400">
            Lưới:
            <select
              value={snapDiv}
              onChange={(e) => setSnapDiv(Number(e.target.value) as SnapDiv)}
              className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-zinc-100"
            >
              <option value={1}>1/4</option>
              <option value={2}>1/8</option>
              <option value={4}>1/16</option>
            </select>
          </label>
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-zinc-200 hover:bg-zinc-700 disabled:opacity-40"
            title="Hoàn tác (Undo)"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-zinc-200 hover:bg-zinc-700 disabled:opacity-40"
            title="Làm lại (Redo)"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-zinc-400">
            {selectedIds.size > 0
              ? `Đang chọn ${selectedIds.size} nốt`
              : "Click đúp thêm nốt · Shift+Click chọn nhiều · Kéo cạnh phải đổi độ dài"}
          </span>
          {selectedIds.size > 0 && (
            <>
              <button
                type="button"
                onClick={toggleHandSelected}
                className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-zinc-200 hover:bg-zinc-700"
              >
                <Hand className="h-3 w-3" /> Đổi tay L/R
              </button>
              <div className="flex items-center gap-0.5">
                {([1, 2, 3, 4, 5] as Finger[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFingerSelected(f)}
                    className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-200 hover:bg-blue-600"
                    title={`Gán ngón ${f}`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={deleteSelected}
                className="inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-500/15 px-2 py-0.5 text-red-300 hover:bg-red-500/25"
              >
                <Trash2 className="h-3 w-3" /> Xóa
              </button>
            </>
          )}
        </div>
      </div>

      {/* Scrollable Canvas Area */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
        <canvas
          ref={canvasRef}
          style={{ width: canvasW, height: canvasH }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={handleDoubleClick}
          className="block cursor-crosshair select-none"
          aria-label="Trình chỉnh sửa nốt nhạc Piano Roll"
        />
      </div>
    </div>
  );
};
