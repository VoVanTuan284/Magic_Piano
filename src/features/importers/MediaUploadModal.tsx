"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileAudio,
  FileImage,
  UploadCloud,
  X,
} from "lucide-react";
import type { AIJobKind, PianoScore } from "@/types/music";
import { aiJobService } from "@/services/aiJobService";
import { storageService } from "@/services/storageService";
import { transcribeAudioWithBasicPitch } from "./basicPitchService";

interface MediaUploadModalProps {
  open: boolean;
  onClose: () => void;
  onScoreLoaded?: (score: PianoScore) => void;
}

/**
 * Upload modal for:
 * - Audio -> Sheet (REAL client-side `@spotify/basic-pitch` TF.js transcription, beta/desktop-only)
 * - Image/PDF -> Sheet (OMR GPU server boundary via `aiJobService`)
 */
export const MediaUploadModal: React.FC<MediaUploadModalProps> = ({
  open,
  onClose,
  onScoreLoaded,
}) => {
  const [kind, setKind] = useState<AIJobKind>("amt");
  const [bpm, setBpm] = useState<number>(120);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const maxBytes = kind === "omr" ? 10 * 1024 * 1024 : 15 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(
        `File vượt quá giới hạn ${kind === "omr" ? "10 MB" : "15 MB"} cho phép.`
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);
    setProgress(0);

    try {
      if (kind === "amt") {
        const { score, trimmed, originalDuration } =
          await transcribeAudioWithBasicPitch(
            file,
            (p) => {
              setProgress(p.percent);
              setMessage(p.stage);
            },
            bpm
          );

        if (score.notes.length === 0) {
          setError(
            "Không nhận diện được nốt nhạc rõ ràng trong đoạn âm thanh này. Hãy thử bản độc tấu piano rõ nét hơn."
          );
          return;
        }

        await storageService.saveScore(score);
        if (trimmed) {
          setMessage(
            `Đã chuyển đổi 60 giây đầu (file gốc ${Math.round(originalDuration)}s) — nhận diện được ${score.notes.length} nốt.`
          );
        }
        onScoreLoaded?.(score);
        onClose();
      } else {
        const result = await aiJobService.submitJob("omr", file);
        setMessage(result.progressMessage || result.error || "Đã gửi yêu cầu OMR.");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Không thể xử lý file: ${err.message}`
          : "Đã xảy ra lỗi khi phân tích âm thanh trên trình duyệt."
      );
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
              Chuyển Audio / Ảnh sang Sheet nhạc
            </h2>
            <p className="text-xs text-slate-500">
              Basic Pitch (TF.js) chạy trực tiếp trên trình duyệt — không cần server
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              setKind("amt");
              setMessage(null);
              setError(null);
            }}
            className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              kind === "amt"
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FileAudio className="h-4 w-4" />
            Audio → Sheet (Chạy thật)
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              setKind("omr");
              setMessage(null);
              setError(null);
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
        </div>

        {kind === "amt" ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-900">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <p>
                  <strong>Sẵn sàng dùng ngay (Beta / Desktop-only):</strong> Chọn file{" "}
                  <code className="rounded bg-emerald-100 px-1">.mp3, .wav, .m4a</code>{" "}
                  (≤ 15 MB). Ưu tiên bản độc tấu piano; file dài hơn{" "}
                  <strong>60 giây</strong> sẽ tự lấy 60 giây đầu để tránh treo tab.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <label htmlFor="amt-bpm" className="font-semibold text-slate-700">
                Tempo ước lượng (BPM) khi dựng sheet:
              </label>
              <input
                id="amt-bpm"
                type="number"
                min={40}
                max={220}
                value={bpm}
                disabled={submitting}
                onChange={(e) =>
                  setBpm(Math.max(40, Math.min(220, Number(e.target.value) || 120)))
                }
                className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono font-semibold text-slate-800"
              />
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                <strong>Khung Upload OMR (Giai đoạn 4):</strong> Hỗ trợ{" "}
                <code className="rounded bg-amber-100 px-1">.png, .jpg, .jpeg, .pdf</code>{" "}
                (≤ 10 MB). Engine nhận diện <strong>Audiveris / oemer</strong> cần
                deploy <code>ai-worker/</code> lên Modal / RunPod Serverless GPU.
              </p>
            </div>
          </div>
        )}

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
          className="mt-4 flex min-h-[124px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs transition hover:border-blue-400 hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:opacity-70"
        >
          <UploadCloud className="mb-2 h-8 w-8 text-blue-600" />
          <span className="text-sm font-semibold text-slate-800">
            {submitting
              ? `Đang xử lý... (${progress}%)`
              : kind === "amt"
                ? "Chọn file audio .mp3 / .wav / .m4a (≤ 15 MB)"
                : "Chọn ảnh hoặc PDF sheet nhạc (≤ 10 MB)"}
          </span>
          <span className="mt-1 text-slate-500">
            {kind === "amt"
              ? "Xử lý 100% trên thiết bị bằng Spotify Basic Pitch (model 0.9 MB)"
              : "Gửi qua lớp trừu tượng /api/ai/jobs"}
          </span>
        </button>

        {submitting && kind === "amt" && (
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        {message && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700">
            {message}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}
      </div>
    </div>
  );
};
