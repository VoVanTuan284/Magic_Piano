"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Cable,
  Columns2,
  FileImage,
  FileMusic,
  Grid3x3,
  Hand,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  Wand2,
  Waves,
} from "lucide-react";
import { formatTime } from "@/lib/musicMath";
import { SAMPLE_SCORES } from "@/lib/sampleScores";
import { playbackClock, useStudioStore } from "@/stores/useStudioStore";
import { useWebMidi } from "@/hooks/useWebMidi";
import { audioEngine } from "@/features/waterfall-player/audioEngine";
import { WaterfallCanvas } from "@/features/waterfall-player/WaterfallCanvas";
import { OsmdViewer } from "@/features/sheet-viewer/OsmdViewer";
import { PianoRollEditor } from "@/features/piano-roll-editor/PianoRollEditor";
import { ScoreImporter } from "@/features/importers/ScoreImporter";
import { MediaUploadModal } from "@/features/importers/MediaUploadModal";
import { recognizeChords } from "@/features/chord-recognition/chordRecognizer";
import {
  computePlayabilityMetrics,
  simplifyPianoScore,
  type SimplificationLevel,
} from "@/features/simplifier/scoreSimplifier";
import { suggestFingering } from "@/features/fingering/fingeringEngine";

type ViewMode = "split" | "waterfall" | "sheet" | "pianoroll";

// Computer keyboard fallback mapping (C4 to C5)
const KEYBOARD_MIDI_MAP: Record<string, number> = {
  a: 60,
  w: 61,
  s: 62,
  e: 63,
  d: 64,
  f: 65,
  t: 66,
  g: 67,
  y: 68,
  h: 69,
  u: 70,
  j: 71,
  k: 72,
};

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5];

export const StudioWorkspace: React.FC = () => {
  const originalScore = useStudioStore((s) => s.originalScore);
  const score = useStudioStore((s) => s.score);
  const duration = useStudioStore((s) => s.duration);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const simplificationLevel = useStudioStore((s) => s.simplificationLevel);
  const transposeToCAm = useStudioStore((s) => s.transposeToCAm);
  const maxHandSpanSemitones = useStudioStore((s) => s.maxHandSpanSemitones);
  const settings = useStudioStore((s) => s.settings);

  const setScore = useStudioStore((s) => s.setScore);
  const applyScoreEdit = useStudioStore((s) => s.applyScoreEdit);
  const setViewScoreWithoutHistory = useStudioStore((s) => s.setViewScoreWithoutHistory);
  const setSimplificationLevel = useStudioStore((s) => s.setSimplificationLevel);
  const setTransposeToCAm = useStudioStore((s) => s.setTransposeToCAm);
  const setMaxHandSpanSemitones = useStudioStore((s) => s.setMaxHandSpanSemitones);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const setCountInRemaining = useStudioStore((s) => s.setCountInRemaining);
  const updateSettings = useStudioStore((s) => s.updateSettings);
  const resetPlayback = useStudioStore((s) => s.resetPlayback);

  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [comparingOriginal, setComparingOriginal] = useState(false);
  const timeDisplayRef = useRef<HTMLSpanElement | null>(null);
  const progressRef = useRef<HTMLInputElement | null>(null);

  const playability = useMemo(() => computePlayabilityMetrics(score), [score]);

  const handleNoteOn = useCallback((midi: number, velocity = 90) => {
    playbackClock.pressedNotes.add(midi);
    audioEngine.playNote(midi, 0.9, velocity);
  }, []);

  const handleNoteOff = useCallback((midi: number) => {
    playbackClock.pressedNotes.delete(midi);
  }, []);

  const midiStatus = useWebMidi({
    onNoteOn: handleNoteOn,
    onNoteOff: handleNoteOff,
  });

  const togglePlay = useCallback(async () => {
    await audioEngine.init();
    const state = useStudioStore.getState();
    if (state.isPlaying) {
      setIsPlaying(false);
      setCountInRemaining(0);
    } else {
      if (playbackClock.currentTime >= state.duration) {
        playbackClock.currentTime = 0;
        playbackClock.triggeredNoteIds.clear();
        playbackClock.lastMetronomeBeat = -1;
      }
      if (state.settings.countInBeats > 0) {
        setCountInRemaining(state.settings.countInBeats);
      }
      setIsPlaying(true);
    }
  }, [setIsPlaying, setCountInRemaining]);

  const seekTo = useCallback((seconds: number) => {
    const dur = useStudioStore.getState().duration;
    const clamped = Math.max(0, Math.min(dur, seconds));
    playbackClock.currentTime = clamped;
    playbackClock.waitingForMidi = false;
    playbackClock.pendingWaitNotes.clear();
    playbackClock.triggeredNoteIds.clear();
    playbackClock.lastMetronomeBeat = -1;
    for (const n of useStudioStore.getState().score.notes) {
      if (n.startTime < clamped - 0.05) {
        playbackClock.triggeredNoteIds.add(n.id);
      }
    }
  }, []);

  // Keyboard shortcuts (Space, Arrows) + computer piano key fallback
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA")
      ) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
        return;
      }
      if (e.code === "ArrowLeft") {
        e.preventDefault();
        seekTo(playbackClock.currentTime - 2);
        return;
      }
      if (e.code === "ArrowRight") {
        e.preventDefault();
        seekTo(playbackClock.currentTime + 2);
        return;
      }

      const key = e.key.toLowerCase();
      if (!e.repeat && key in KEYBOARD_MIDI_MAP) {
        audioEngine.init();
        handleNoteOn(KEYBOARD_MIDI_MAP[key], 90);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key in KEYBOARD_MIDI_MAP) {
        handleNoteOff(KEYBOARD_MIDI_MAP[key]);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [togglePlay, seekTo, handleNoteOn, handleNoteOff]);

  const handleSampleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const found = SAMPLE_SCORES.find((s) => s.id === e.target.value);
    if (found) {
      setComparingOriginal(false);
      setScore(found.create());
    }
  };

  const handleApplySimplification = (
    level: SimplificationLevel,
    nextTranspose = transposeToCAm,
    nextSpan = maxHandSpanSemitones
  ) => {
    setSimplificationLevel(level);
    setComparingOriginal(false);
    const simplified = simplifyPianoScore(originalScore, {
      level,
      maxHandSpanSemitones: nextSpan,
      transposeToCAm: nextTranspose,
    });
    const fingered = suggestFingering(simplified, { maxHandSpanSemitones: nextSpan });
    setViewScoreWithoutHistory(fingered);
  };

  const handleToggleCompare = () => {
    if (comparingOriginal) {
      setComparingOriginal(false);
      handleApplySimplification(simplificationLevel);
    } else {
      setComparingOriginal(true);
      setViewScoreWithoutHistory(originalScore);
    }
  };

  const handleAutoFinger = () => {
    const next = suggestFingering(score, { maxHandSpanSemitones });
    applyScoreEdit(next);
  };

  const handleDetectChords = () => {
    const chords = recognizeChords(score, 1);
    applyScoreEdit({ ...score, chords });
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Top Studio Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/80 px-4 py-2 backdrop-blur">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight text-white"
          >
            <Music2 className="h-5 w-5 text-blue-400" />
            <span>PianoAI Studio</span>
          </Link>
          <span className="hidden text-zinc-600 sm:inline">|</span>
          <div className="hidden flex-col sm:flex">
            <span className="text-xs font-medium text-zinc-200">
              {score.title}
              {comparingOriginal && (
                <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                  Bản gốc
                </span>
              )}
            </span>
            <span className="text-[11px] text-zinc-400">
              {score.notes.length} nốt · {playability.nps} nốt/giây · Độ khó{" "}
              {playability.difficultyScore}/100
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={SAMPLE_SCORES.some((s) => s.id === score.id) ? score.id : ""}
            onChange={handleSampleChange}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-blue-500 focus:outline-none"
            aria-label="Chọn bài mẫu"
          >
            <option value="" disabled>
              Chọn bài mẫu...
            </option>
            {SAMPLE_SCORES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <ScoreImporter onScoreLoaded={setScore} />

          <button
            type="button"
            onClick={() => setMediaModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
            title="Khung tải Ảnh/PDF (OMR) & Audio (Basic Pitch Beta)"
          >
            <FileImage className="h-3.5 w-3.5 text-amber-400" />
            PDF / Audio
          </button>

          {/* View Mode Toggle */}
          <div className="flex items-center rounded-lg border border-zinc-700 bg-zinc-800 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`rounded-md px-2 py-1 transition ${
                viewMode === "split" ? "bg-blue-600 text-white" : "text-zinc-300 hover:text-white"
              }`}
              title="Chia đôi Waterfall & Sheet"
            >
              <Columns2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("waterfall")}
              className={`rounded-md px-2 py-1 transition ${
                viewMode === "waterfall"
                  ? "bg-blue-600 text-white"
                  : "text-zinc-300 hover:text-white"
              }`}
              title="Chỉ xem Waterfall"
            >
              <Waves className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("sheet")}
              className={`rounded-md px-2 py-1 transition ${
                viewMode === "sheet" ? "bg-blue-600 text-white" : "text-zinc-300 hover:text-white"
              }`}
              title="Chỉ xem Sheet (OSMD + Overlay)"
            >
              <FileMusic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("pianoroll")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${
                viewMode === "pianoroll"
                  ? "bg-blue-600 text-white"
                  : "text-zinc-300 hover:text-white"
              }`}
              title="Trình sửa nốt kéo thả (Piano Roll)"
            >
              <Grid3x3 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Web MIDI status badge */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              midiStatus.connectedDevices.length > 0
                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                : midiStatus.supported
                  ? "border-zinc-700 bg-zinc-800 text-zinc-300"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-300"
            }`}
            title={
              midiStatus.connectedDevices.length > 0
                ? `Đã kết nối: ${midiStatus.connectedDevices.join(", ")}`
                : midiStatus.error || "Chưa cắm đàn MIDI. Có thể dùng bàn phím A–K hoặc chạm phím ảo."
            }
          >
            <Cable className="h-3 w-3" />
            {midiStatus.connectedDevices.length > 0
              ? `MIDI: ${midiStatus.connectedDevices.length}`
              : midiStatus.supported
                ? "Chưa cắm MIDI"
                : "Phím ảo/A–K"}
          </div>
        </div>
      </header>

      {/* Phase 2 Smart Tools Sub-bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-900/50 px-4 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-zinc-400">Đơn giản hóa:</span>
          <div className="flex items-center rounded-lg border border-zinc-700 bg-zinc-800 p-0.5 text-[11px]">
            {(
              [
                { id: "original", label: "Gốc" },
                { id: "intermediate", label: "Trung bình" },
                { id: "easy", label: "Dễ" },
              ] as Array<{ id: SimplificationLevel; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleApplySimplification(opt.id)}
                className={`rounded px-2 py-0.5 transition ${
                  simplificationLevel === opt.id && !comparingOriginal
                    ? "bg-blue-600 text-white"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="flex cursor-pointer items-center gap-1 text-[11px] text-zinc-300">
            <input
              type="checkbox"
              checked={transposeToCAm}
              onChange={(e) => {
                const next = e.target.checked;
                setTransposeToCAm(next);
                if (simplificationLevel === "easy") {
                  handleApplySimplification("easy", next, maxHandSpanSemitones);
                }
              }}
              className="accent-blue-500"
            />
            Dịch C/Am (khi Dễ)
          </label>

          <select
            value={maxHandSpanSemitones}
            onChange={(e) => {
              const span = Number(e.target.value);
              setMaxHandSpanSemitones(span);
              if (simplificationLevel !== "original") {
                handleApplySimplification(simplificationLevel, transposeToCAm, span);
              }
            }}
            className="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-200"
            aria-label="Độ mở bàn tay"
          >
            <option value={10}>Tay nhỏ (quãng 7)</option>
            <option value={12}>Tiêu chuẩn (quãng 8)</option>
            <option value={14}>Tay rộng (quãng 9)</option>
          </select>

          {simplificationLevel !== "original" && (
            <button
              type="button"
              onClick={handleToggleCompare}
              className={`rounded border px-2 py-0.5 text-[11px] transition ${
                comparingOriginal
                  ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-300 hover:text-white"
              }`}
            >
              {comparingOriginal ? "Về bản đơn giản" : "So sánh bản gốc"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDetectChords}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
          >
            <Sparkles className="h-3 w-3 text-purple-400" />
            Nhận diện hợp âm
          </button>
          <button
            type="button"
            onClick={handleAutoFinger}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
          >
            <Wand2 className="h-3 w-3 text-emerald-400" />
            Gợi ý ngón (Viterbi)
          </button>
        </div>
      </div>

      {/* Main Studio Area */}
      <main className="flex min-h-0 flex-1 flex-col gap-2 p-2.5">
        {viewMode === "pianoroll" ? (
          <section className="min-h-0 flex-1">
            <PianoRollEditor />
          </section>
        ) : (
          <>
            {viewMode !== "waterfall" && (
              <section
                className={`min-h-0 ${viewMode === "split" ? "flex-[0.44]" : "flex-1"}`}
              >
                <OsmdViewer score={score} />
              </section>
            )}

            {viewMode !== "sheet" && (
              <section
                className={`relative min-h-0 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 ${
                  viewMode === "split" ? "flex-[0.56]" : "flex-1"
                }`}
              >
                <WaterfallCanvas
                  onVirtualNoteOn={handleNoteOn}
                  onVirtualNoteOff={handleNoteOff}
                  timeDisplayRef={timeDisplayRef}
                  progressRef={progressRef}
                />
                <div className="pointer-events-none absolute left-3 top-2.5 flex items-center gap-3 rounded-md bg-zinc-900/75 px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-green-500" />
                    Tay trái (L)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
                    Tay phải (R)
                  </span>
                  <span className="hidden text-zinc-500 md:inline">
                    Phím máy tính: A–K (C4–C5) · Space: Phát/Dừng
                  </span>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Bottom Practice Control Dock */}
      <footer className="border-t border-zinc-800 bg-zinc-900/90 px-4 py-2">
        <div className="mb-2 flex items-center gap-3">
          <span
            ref={timeDisplayRef}
            className="w-24 font-mono text-xs text-zinc-300"
          >
            0:00 / {formatTime(duration)}
          </span>
          <input
            ref={progressRef}
            type="range"
            min={0}
            max={1000}
            defaultValue={0}
            onChange={(e) => {
              const ratio = Number(e.target.value) / 1000;
              seekTo(ratio * duration);
            }}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-zinc-700 accent-blue-500"
            aria-label="Thanh thời gian phát nhạc"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" /> Tạm dừng
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" /> Phát
                </>
              )}
            </button>
            <button
              type="button"
              onClick={resetPlayback}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
              title="Về đầu bài"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <select
              value={settings.playbackRate}
              onChange={(e) =>
                updateSettings({ playbackRate: Number(e.target.value) })
              }
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-xs text-zinc-100"
              aria-label="Tốc độ phát"
            >
              {SPEED_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}x
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                updateSettings({ playLeftHand: !settings.playLeftHand })
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                settings.playLeftHand
                  ? "border-green-500/50 bg-green-500/15 text-green-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-500"
              }`}
              title="Bật/tắt tay trái"
            >
              <Hand className="h-3.5 w-3.5" /> L
            </button>
            <button
              type="button"
              onClick={() =>
                updateSettings({ playRightHand: !settings.playRightHand })
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                settings.playRightHand
                  ? "border-blue-500/50 bg-blue-500/15 text-blue-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-500"
              }`}
              title="Bật/tắt tay phải"
            >
              <Hand className="h-3.5 w-3.5" /> R
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ waitMode: !settings.waitMode })}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                settings.waitMode
                  ? "border-yellow-500/60 bg-yellow-500/15 text-yellow-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-300 hover:text-white"
              }`}
              title="Chế độ chờ phím đúng mới chạy tiếp"
            >
              Chờ phím
            </button>

            <button
              type="button"
              onClick={() =>
                updateSettings({ metronomeEnabled: !settings.metronomeEnabled })
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                settings.metronomeEnabled
                  ? "border-purple-500/60 bg-purple-500/15 text-purple-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-300 hover:text-white"
              }`}
              title="Bật/tắt máy đánh nhịp"
            >
              <Timer className="h-3.5 w-3.5" /> Nhịp
            </button>
            <button
              type="button"
              onClick={() =>
                updateSettings({
                  countInBeats: settings.countInBeats === 4 ? 0 : 4,
                })
              }
              className={`rounded-lg border px-2.5 py-1.5 text-xs transition ${
                settings.countInBeats === 4
                  ? "border-purple-500/60 bg-purple-500/15 text-purple-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-300 hover:text-white"
              }`}
              title="Đếm ngược 4 phách trước khi vào bài"
            >
              Đếm 4
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateSettings({ loopStartTime: playbackClock.currentTime })
              }
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-700"
            >
              A: {formatTime(settings.loopStartTime)}
            </button>
            <button
              type="button"
              onClick={() =>
                updateSettings({
                  loopEndTime: Math.max(
                    settings.loopStartTime + 0.5,
                    playbackClock.currentTime
                  ),
                })
              }
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-700"
            >
              B: {formatTime(settings.loopEndTime)}
            </button>
            <button
              type="button"
              onClick={() =>
                updateSettings({ loopEnabled: !settings.loopEnabled })
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                settings.loopEnabled
                  ? "border-yellow-500/60 bg-yellow-500/15 text-yellow-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-300 hover:text-white"
              }`}
            >
              <Repeat className="h-3.5 w-3.5" /> Lặp
            </button>

            <div className="flex items-center gap-1.5 pl-1">
              <Volume2 className="h-3.5 w-3.5 text-zinc-400" />
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.volume * 100)}
                onChange={(e) => {
                  const vol = Number(e.target.value) / 100;
                  audioEngine.setVolume(vol);
                  updateSettings({ volume: vol });
                }}
                className="h-1 w-20 cursor-pointer accent-blue-500"
                aria-label="Âm lượng"
              />
            </div>
          </div>
        </div>
      </footer>

      <MediaUploadModal
        open={mediaModalOpen}
        onClose={() => setMediaModalOpen(false)}
      />
    </div>
  );
};
