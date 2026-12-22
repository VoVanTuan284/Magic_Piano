"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import type { ChordSymbol, PedalEvent, PianoScore } from "@/types/music";
import { pianoScoreToMusicXml } from "@/services/musicParser";
import { useStudioStore } from "@/stores/useStudioStore";

interface OsmdViewerProps {
  score: PianoScore;
}

/**
 * Read-only sheet music renderer using OpenSheetMusicDisplay (OSMD)
 * paired with an interactive SVG/HTML annotation overlay for dragging
 * chord symbols and pedal marks directly in sync with `PianoScore`.
 */
export const OsmdViewer: React.FC<OsmdViewerProps> = ({ score }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<SVGSVGElement | null>(null);
  const applyScoreEdit = useStudioStore((s) => s.applyScoreEdit);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showOverlay, setShowOverlay] = useState(true);
  const [draggingChordIdx, setDraggingChordIdx] = useState<number | null>(null);
  const [draggingPedalIdx, setDraggingPedalIdx] = useState<number | null>(null);

  const xml = useMemo(() => pianoScoreToMusicXml(score), [score]);

  const maxTick = useMemo(() => {
    const noteMax = score.notes.reduce(
      (m, n) => Math.max(m, n.startTick + n.durationTick),
      score.ppq * 8
    );
    return Math.max(noteMax, score.ppq * 8);
  }, [score.notes, score.ppq]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    setLoading(true);
    setError(null);
    container.innerHTML = "";

    (async () => {
      try {
        const { OpenSheetMusicDisplay } = await import("opensheetmusicdisplay");
        if (cancelled || !containerRef.current) return;

        const osmd = new OpenSheetMusicDisplay(containerRef.current, {
          autoResize: true,
          backend: "svg",
          drawTitle: true,
          drawComposer: true,
          drawPartNames: false,
          drawFingerings: true,
          followCursor: false,
        });

        await osmd.load(xml);
        if (cancelled) return;
        osmd.render();
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setLoading(false);
        setError(
          err instanceof Error
            ? `Không thể hiển thị sheet nhạc: ${err.message}`
            : "Không thể hiển thị sheet nhạc từ file này."
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [xml]);

  const tickFromClientX = (clientX: number): number => {
    const svg = overlayRef.current;
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const ppq = score.ppq || 480;
    const rawTick = ratio * maxTick;
    // Snap to nearest half-beat
    const snap = ppq / 2;
    return Math.round(rawTick / snap) * snap;
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingChordIdx === null && draggingPedalIdx === null) return;
    const tick = tickFromClientX(e.clientX);

    if (draggingChordIdx !== null) {
      const nextChords: ChordSymbol[] = score.chords.map((c, i) =>
        i === draggingChordIdx ? { ...c, tick } : c
      );
      applyScoreEdit({ ...score, chords: nextChords });
    } else if (draggingPedalIdx !== null) {
      const nextPedals: PedalEvent[] = score.pedals.map((p, i) => {
        if (i !== draggingPedalIdx) return p;
        const span = Math.max(score.ppq, p.endTick - p.startTick);
        return { ...p, startTick: tick, endTick: tick + span };
      });
      applyScoreEdit({ ...score, pedals: nextPedals });
    }
  };

  const handleOverlayPointerUp = () => {
    setDraggingChordIdx(null);
    setDraggingPedalIdx(null);
  };

  const addChordAtEnd = () => {
    const label = window.prompt("Nhập ký hiệu hợp âm (vd: C, Am, F, G7):", "C");
    if (!label || !label.trim()) return;
    const nextTick = Math.min(
      maxTick - score.ppq,
      score.chords.length > 0
        ? score.chords[score.chords.length - 1].tick + score.ppq * 2
        : 0
    );
    applyScoreEdit({
      ...score,
      chords: [...score.chords, { tick: Math.max(0, nextTick), symbol: label.trim() }],
    });
  };

  const removeChord = (idx: number) => {
    applyScoreEdit({
      ...score,
      chords: score.chords.filter((_, i) => i !== idx),
    });
  };

  const addPedal = () => {
    const ppq = score.ppq || 480;
    const startTick =
      score.pedals.length > 0
        ? score.pedals[score.pedals.length - 1].endTick
        : 0;
    applyScoreEdit({
      ...score,
      pedals: [
        ...score.pedals,
        {
          startTick: Math.min(startTick, maxTick - ppq * 2),
          endTick: Math.min(startTick + ppq * 4, maxTick),
          type: "sustain",
        },
      ],
    });
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-zinc-800 bg-white text-zinc-900">
      {/* Interactive SVG Annotation Overlay Strip (Chords + Pedal) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-1 text-[11px] text-zinc-600">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOverlay((v) => !v)}
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-medium transition ${
              showOverlay
                ? "border-blue-300 bg-blue-50 text-blue-700"
                : "border-zinc-300 bg-white text-zinc-600"
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            Overlay Hợp âm / Pedal
          </button>
          <span className="hidden text-zinc-400 md:inline">
            Kéo thả nhãn hợp âm & thanh pedal để canh lại vị trí trên bài
          </span>
        </div>
        {showOverlay && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={addChordAtEnd}
              className="inline-flex items-center gap-0.5 rounded border border-zinc-300 bg-white px-1.5 py-0.5 text-zinc-700 hover:bg-zinc-100"
            >
              <Plus className="h-3 w-3" /> Hợp âm
            </button>
            <button
              type="button"
              onClick={addPedal}
              className="inline-flex items-center gap-0.5 rounded border border-zinc-300 bg-white px-1.5 py-0.5 text-zinc-700 hover:bg-zinc-100"
            >
              <Plus className="h-3 w-3" /> Pedal
            </button>
          </div>
        )}
      </div>

      {showOverlay && (
        <div className="border-b border-zinc-200 bg-zinc-50/70 px-3 py-1">
          <svg
            ref={overlayRef}
            className="h-12 w-full select-none overflow-visible"
            onPointerMove={handleOverlayPointerMove}
            onPointerUp={handleOverlayPointerUp}
            onPointerLeave={handleOverlayPointerUp}
          >
            {/* Baseline */}
            <line
              x1="0"
              y1="22"
              x2="100%"
              y2="22"
              stroke="#e4e4e7"
              strokeWidth="1"
            />
            <text x="0" y="13" fontSize="9" fill="#a1a1aa">
              Hợp âm
            </text>
            <text x="0" y="42" fontSize="9" fill="#a1a1aa">
              Pedal
            </text>

            {/* Draggable pedal marks */}
            {score.pedals.map((p, idx) => {
              const leftPct = (p.startTick / maxTick) * 100;
              const widthPct = Math.max(4, ((p.endTick - p.startTick) / maxTick) * 100);
              return (
                <g
                  key={`pedal_${idx}`}
                  className="cursor-ew-resize"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDraggingPedalIdx(idx);
                  }}
                >
                  <rect
                    x={`${leftPct}%`}
                    y="32"
                    width={`${widthPct}%`}
                    height="12"
                    rx="3"
                    fill="#dbeafe"
                    stroke="#3b82f6"
                    strokeWidth="1"
                  />
                  <text
                    x={`${leftPct + 0.6}%`}
                    y="41"
                    fontSize="8.5"
                    fill="#1d4ed8"
                    fontWeight="600"
                  >
                    Ped
                  </text>
                </g>
              );
            })}

            {/* Draggable chord symbols */}
            {score.chords.map((c, idx) => {
              const leftPct = Math.min(95, (c.tick / maxTick) * 100);
              return (
                <g
                  key={`chord_${idx}_${c.symbol}`}
                  className="cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDraggingChordIdx(idx);
                  }}
                  onDoubleClick={() => removeChord(idx)}
                >
                  <rect
                    x={`${leftPct}%`}
                    y="4"
                    width="34"
                    height="18"
                    rx="4"
                    fill="#18181b"
                  />
                  <text
                    x={`${leftPct}%`}
                    y="16"
                    dx="17"
                    fontSize="10"
                    fill="#ffffff"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    {c.symbol}
                  </text>
                </g>
              );
            })}
          </svg>
          {score.chords.length > 0 && (
            <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-zinc-400">
              <Trash2 className="h-2.5 w-2.5" />
              Click đúp vào nhãn hợp âm để xóa
            </div>
          )}
        </div>
      )}

      {/* OSMD Read-only Sheet Canvas */}
      <div className="min-h-0 flex-1 overflow-auto">
        {loading && (
          <div className="flex h-full items-center justify-center p-6 text-sm text-zinc-500">
            Đang dựng bản sheet nhạc (OSMD)...
          </div>
        )}
        {error && (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-red-600">
            {error}
          </div>
        )}
        <div
          ref={containerRef}
          className={`min-h-[200px] w-full px-3 py-2 ${loading || error ? "hidden" : ""}`}
        />
      </div>
    </div>
  );
};
