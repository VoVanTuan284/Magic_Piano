"use client";

import React, { useRef, useState } from "react";
import { Upload } from "lucide-react";
import type { PianoScore } from "@/types/music";
import { parseUploadedScoreFile } from "@/services/musicParser";
import { storageService } from "@/services/storageService";

interface ScoreImporterProps {
  onScoreLoaded: (score: PianoScore) => void;
}

export const ScoreImporter: React.FC<ScoreImporterProps> = ({ onScoreLoaded }) => {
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
    <div className="relative flex items-center gap-2">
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
        className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 transition hover:bg-zinc-700 disabled:opacity-50"
      >
        <Upload className="h-3.5 w-3.5 text-blue-400" />
        {loading ? "Đang đọc..." : "Tải MIDI / MusicXML"}
      </button>
      {error && (
        <span className="max-w-xs truncate text-xs text-red-400" title={error}>
          {error}
        </span>
      )}
    </div>
  );
};
