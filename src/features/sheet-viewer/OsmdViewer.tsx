"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { PianoScore } from "@/types/music";
import { pianoScoreToMusicXml } from "@/services/musicParser";

interface OsmdViewerProps {
  score: PianoScore;
}

/**
 * Read-only sheet music renderer using OpenSheetMusicDisplay (OSMD).
 * Annotation drag-and-drop overlay will layer on top in Phase 2–3.
 */
export const OsmdViewer: React.FC<OsmdViewerProps> = ({ score }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const xml = useMemo(() => pianoScoreToMusicXml(score), [score]);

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

  return (
    <div className="relative h-full w-full overflow-auto rounded-xl border border-zinc-800 bg-white text-zinc-900">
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
        className={`min-h-[240px] w-full px-3 py-2 ${loading || error ? "hidden" : ""}`}
      />
    </div>
  );
};
