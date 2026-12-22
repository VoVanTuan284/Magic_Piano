"use client";

import React, { useRef, useState } from "react";
import { AlertTriangle, FileAudio, FileImage, UploadCloud, X } from "lucide-react";
import type { AIJobKind } from "@/types/music";
import { aiJobService } from "@/services/aiJobService";

interface MediaUploadModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Upload modal for Audio (Basic Pitch TF.js beta boundary) and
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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-upload-title"
    >
      <div className="safe-pb w-full max-w-lg rounded-t-3xl border border-slate-200 bg-white p-5 text-slate-800 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div>
            <h2 id="media-upload-title" className="text-base font-bold text-slate-900">
              Nhập Ảnh/PDF & Audio bằng AI
            </h2>
            <p className="text-xs text-slate-500">
              Chuyển đổi tự động sang định dạng luyện tập PianoScore
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setKind("omr");
              setMessage(null);
            }}
            className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              kind === "omr"
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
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
            className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              kind === "amt"
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FileAudio className="h-4 w-4" />
            Audio (Beta)
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            {kind === "omr" ? (
              <p>
                <strong>Khung Upload OMR (Giai đoạn 2):</strong> Hỗ trợ{" "}
                <code className="rounded bg-amber-100 px-1">.png, .jpg, .jpeg, .pdf</code>{" "}
                (≤ 10 MB). Engine nhận diện <strong>Audiveris / oemer</strong> sẽ kích
                hoạt ở <strong>Giai đoạn 4 (GPU Server)</strong>.
              </p>
            ) : (
              <p>
                <strong>Audio-to-Score (Beta / Desktop-only):</strong> Hỗ trợ{" "}
                <code className="rounded bg-amber-100 px-1">.mp3, .wav, .m4a</code>{" "}
                (≤ 15 MB, khuyến nghị <strong>≤ 60 giây</strong>). Phiên bản đầy đủ sẽ
                chạy trên GPU Server ở Giai đoạn 4.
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
          className="mt-4 flex min-h-[128px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs transition hover:border-blue-400 hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <UploadCloud className="mb-2 h-8 w-8 text-blue-600" />
          <span className="text-sm font-semibold text-slate-800">
            {submitting
              ? "Đang gửi yêu cầu..."
              : kind === "omr"
                ? "Chọn ảnh hoặc PDF sheet nhạc (≤ 10 MB)"
                : "Chọn file audio .mp3 / .wav / .m4a (≤ 15 MB)"}
          </span>
          <span className="mt-1 text-slate-500">
            Xử lý qua lớp trừu tượng <code>aiJobService</code>
          </span>
        </button>

        {message && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700">
            {message}
          </div>
        )}
      </div>
    </div>
  );
};
