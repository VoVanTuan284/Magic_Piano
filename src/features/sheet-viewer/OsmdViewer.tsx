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
 * paired with an interactive SVG annotation overlay for dragging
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
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOverlay((v) => !v)}
            className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 font-semibold transition ${
              showOverlay
                ? "border-blue-300 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            Hợp âm / Pedal
          </button>
          <span className="hidden text-slate-400 md:inline">
            Kéo thả trực tiếp nhãn hợp âm & thanh pedal
          </span>
        </div>
        {showOverlay && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={addChordAtEnd}
              className="inline-flex min-h-[30px] cursor-pointer items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 font-medium text-slate-700 hover:bg-slate-100"
            >
              <Plus className="h-3 w-3 text-blue-600" /> Hợp âm
            </button>
            <button
              type="button"
              onClick={addPedal}
              className="inline-flex min-h-[30px] cursor-pointer items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 font-medium text-slate-700 hover:bg-slate-100"
            >
              <Plus className="h-3 w-3 text-blue-600" /> Pedal
            </button>
          </div>
        )}
      </div>

      {showOverlay && (
        <div className="border-b border-slate-100 bg-slate-50/60 px-3 py-1.5">
          <svg
            ref={overlayRef}
            className="h-12 w-full select-none overflow-visible touch-none"
            onPointerMove={handleOverlayPointerMove}
            onPointerUp={handleOverlayPointerUp}
            onPointerLeave={handleOverlayPointerUp}
          >
            <line
              x1="0"
              y1="22"
              x2="100%"
              y2="22"
              stroke="#e2e8f0"
              strokeWidth="1"
            />
            <text x="0" y="13" fontSize="9" fill="#64748b" fontWeight="600">
              Hợp âm
            </text>
            <text x="0" y="42" fontSize="9" fill="#64748b" fontWeight="600">
              Pedal
            </text>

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
                    rx="4"
                    fill="#dbeafe"
                    stroke="#2563eb"
                    strokeWidth="1"
                  />
                  <text
                    x={`${leftPct + 0.6}%`}
                    y="41"
                    fontSize="8.5"
                    fill="#1d4ed8"
                    fontWeight="700"
                  >
                    Ped
                  </text>
                </g>
              );
            })}

            {score.chords.map((c, idx) => {
              const leftPct = Math.min(93, (c.tick / maxTick) * 100);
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
                    y="3"
                    width="36"
                    height="19"
                    rx="5"
                    fill="#0f172a"
                  />
                  <text
                    x={`${leftPct}%`}
                    y="16"
                    dx="18"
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
            <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-slate-400">
              <Trash2 className="h-2.5 w-2.5" />
              Click đúp nhãn hợp âm để xóa
            </div>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto">
        {loading && (
          <div className="flex h-full items-center justify-center p-6 text-sm text-slate-500">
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
          className={`min-h-[180px] w-full px-3 py-2 ${loading || error ? "hidden" : ""}`}
        />
      </div>
    </div>
  );
};
