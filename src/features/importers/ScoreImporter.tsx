"use client";

import React, { useRef, useState } from "react";
import { Upload } from "lucide-react";
import type { PianoScore } from "@/types/music";
import { parseUploadedScoreFile } from "@/services/musicParser";
import { storageService } from "@/services/storageService";

interface ScoreImporterProps {
  onScoreLoaded: (score: PianoScore) => void;
  fullWidth?: boolean;
}

export const ScoreImporter: React.FC<ScoreImporterProps> = ({
  onScoreLoaded,
  fullWidth = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setLoading(true);
    setError(null);
    try {
      const score = await parseUploadedScoreFile(file);
      await storageService.saveScore(score);
      onScoreLoaded(score);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi đọc file bản nhạc."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`relative flex flex-col gap-1 ${fullWidth ? "w-full" : ""}`}>
      <input
        ref={inputRef}
        type="file"
        accept=".mid,.midi,.xml,.musicxml,.mxl"
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
        className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-60 ${
          fullWidth ? "min-h-[44px] w-full" : ""
        }`}
      >
        <Upload className="h-4 w-4 text-blue-600" />
        {loading ? "Đang đọc file..." : "Tải MIDI / MusicXML"}
      </button>
      {error && (
        <span
          className="text-[11px] font-medium text-red-600"
          role="alert"
          title={error}
        >
          {error}
        </span>
      )}
    </div>
  );
};
