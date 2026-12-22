"use client";

import React, { useRef, useState } from "react";
import { AlertTriangle, FileAudio, FileImage, X } from "lucide-react";
import type { AIJobKind } from "@/types/music";
import { aiJobService } from "@/services/aiJobService";

interface MediaUploadModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Upload drawer/modal for Audio (Basic Pitch TF.js beta boundary) and
 * Image/PDF (OMR GPU server boundary) per PROJECT_SPEC.md Section 6.2.
 */
export const MediaUploadModal: React.FC<MediaUploadModalProps> = ({
  open,
  onClose,
}) => {
  const [kind, setKind] = useState<AIJobKind>("omr");
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const maxBytes = kind === "omr" ? 10 * 1024 * 1024 : 15 * 1024 * 1024;
    if (file.size > maxBytes) {
      setMessage(
        `File vượt quá giới hạn ${kind === "omr" ? "10 MB" : "15 MB"} cho phép.`
      );
      return;
    }

    setSubmitting(true);
    setMessage(null);
    try {
      const result = await aiJobService.submitJob(kind, file);
      setMessage(result.progressMessage || result.error || "Đã gửi yêu cầu.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="text-sm font-semibold text-white">
            Nhập Ảnh/PDF (OMR) & Audio → Sheet (Beta)
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setKind("omr");
              setMessage(null);
            }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
              kind === "omr"
                ? "border-blue-500 bg-blue-500/15 text-blue-300"
                : "border-zinc-700 bg-zinc-800/60 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <FileImage className="h-4 w-4" />
            Ảnh / PDF (OMR)
          </button>
          <button
            type="button"
            onClick={() => {
              setKind("amt");
              setMessage(null);
            }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
              kind === "amt"
                ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                : "border-zinc-700 bg-zinc-800/60 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <FileAudio className="h-4 w-4" />
            Audio → Sheet (Beta)
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            {kind === "omr" ? (
              <p>
                <strong>Giai đoạn 2 (Khung Upload):</strong> Chấp nhận{" "}
                <code>.png, .jpg, .jpeg, .pdf</code> (≤ 10 MB). Engine nhận diện{" "}
                <code>Audiveris / oemer</code> sẽ được kích hoạt ở{" "}
                <strong>Giai đoạn 4 (GPU Server)</strong> qua Modal/RunPod Async API.
              </p>
            ) : (
              <p>
                <strong>Audio-to-Score (Beta / Desktop-only):</strong> Chấp nhận{" "}
                <code>.mp3, .wav, .m4a</code> (≤ 15 MB, khuyến nghị{" "}
                <strong>≤ 60 giây</strong>). Xử lý <code>Basic Pitch (TF.js)</code>{" "}
                trên trình duyệt có thể nặng trên thiết bị di động/máy yếu; bản đầy đủ{" "}
                (Demucs + ByteDance) sẽ chạy trên GPU Server ở Giai đoạn 4.
              </p>
            )}
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={kind === "omr" ? ".png,.jpg,.jpeg,.pdf" : ".mp3,.wav,.m4a"}
          onChange={handleFile}
          className="hidden"
        />

        <button
          type="button"
          disabled={submitting}
          onClick={() => inputRef.current?.click()}
          className="mt-4 flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-800/40 px-4 py-8 text-xs text-zinc-300 transition hover:border-blue-500 hover:bg-zinc-800 disabled:opacity-50"
        >
          <span className="font-medium text-white">
            {submitting
              ? "Đang gửi qua aiJobService..."
              : kind === "omr"
                ? "Chọn ảnh hoặc PDF sheet nhạc (≤ 10 MB)"
                : "Chọn file audio .mp3 / .wav / .m4a (≤ 15 MB)"}
          </span>
          <span className="mt-1 text-zinc-500">
            Mọi request đi qua lớp trừu tượng src/services/aiJobService.ts
          </span>
        </button>

        {message && (
          <div className="mt-3 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs text-zinc-200">
            {message}
          </div>
        )}
      </div>
    </div>
  );
};
