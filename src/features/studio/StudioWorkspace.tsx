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
  SlidersHorizontal,
  Sparkles,
  Timer,
  Volume2,
  Wand2,
  Waves,
  X,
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
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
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

  const renderSimplifierControls = (mobile = false) => (
    <div className={mobile ? "space-y-4" : "flex flex-wrap items-center gap-2"}>
      <div className={mobile ? "space-y-2" : "flex items-center gap-2"}>
        <span className="text-xs font-semibold text-slate-600">Đơn giản hóa:</span>
        <div
          className={`grid grid-cols-3 rounded-xl border border-slate-200 bg-slate-100 p-0.5 ${
            mobile ? "gap-1" : "text-[11px]"
          }`}
        >
          {(
            [
              { id: "original", label: "Gốc" },
              { id: "intermediate", label: "Vừa" },
              { id: "easy", label: "Dễ" },
            ] as Array<{ id: SimplificationLevel; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleApplySimplification(opt.id)}
              className={`cursor-pointer rounded-lg px-2.5 font-semibold transition ${
                mobile ? "min-h-[42px] text-xs" : "min-h-[28px] text-[11px]"
              } ${
                simplificationLevel === opt.id && !comparingOriginal
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <label
        className={`flex cursor-pointer items-center gap-2 text-slate-700 ${
          mobile ? "min-h-[40px] text-sm font-medium" : "text-[11px] font-medium"
        }`}
      >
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
          className="h-4 w-4 rounded accent-blue-600"
        />
        Dịch tông C / Am (chế độ Dễ)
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
        className={`cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 font-medium text-slate-700 ${
          mobile ? "min-h-[44px] w-full text-sm" : "min-h-[32px] text-[11px]"
        }`}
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
          className={`cursor-pointer rounded-xl border px-3 font-semibold transition ${
            mobile ? "min-h-[44px] w-full text-sm" : "min-h-[32px] text-[11px]"
          } ${
            comparingOriginal
              ? "border-orange-300 bg-orange-50 text-orange-700"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          }`}
        >
          {comparingOriginal ? "Về bản đơn giản" : "So sánh bản gốc"}
        </button>
      )}
    </div>
  );

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#F8FAFC] text-[#1E293B]">
      {/* Top Studio Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-3 backdrop-blur-md sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            className="flex shrink-0 cursor-pointer items-center gap-2 font-bold text-slate-900"
            aria-label="Về trang chủ PianoAI Studio"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <Music2 className="h-4 w-4" />
            </div>
            <span className="hidden text-sm tracking-tight sm:inline">
              PianoAI Studio
            </span>
          </Link>

          <span className="hidden h-5 w-px bg-slate-200 sm:inline" />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-bold text-slate-900 sm:text-sm">
                {score.title}
              </span>
              {comparingOriginal && (
                <span className="shrink-0 rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
                  Gốc
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-slate-500">
              {score.notes.length} nốt · {playability.nps} nốt/giây · Độ khó{" "}
              {playability.difficultyScore}/100
            </p>
          </div>
        </div>

        {/* Desktop Header Actions */}
        <div className="hidden items-center gap-2 lg:flex">
          <select
            value={SAMPLE_SCORES.some((s) => s.id === score.id) ? score.id : ""}
            onChange={handleSampleChange}
            className="min-h-[40px] cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-blue-300"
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
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-semibold text-orange-700 transition hover:bg-orange-100"
          >
            <FileImage className="h-4 w-4" />
            PDF / Audio
          </button>

          {/* View Mode Segmented Switch */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5">
            {(
              [
                { id: "split", icon: Columns2, label: "Chia đôi" },
                { id: "waterfall", icon: Waves, label: "Waterfall" },
                { id: "sheet", icon: FileMusic, label: "Sheet" },
                { id: "pianoroll", icon: Grid3x3, label: "Piano Roll" },
              ] as const
            ).map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewMode(v.id)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition ${
                    viewMode === v.id
                      ? "bg-white text-blue-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                  title={v.label}
                  aria-label={v.label}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">{v.label}</span>
                </button>
              );
            })}
          </div>

          {/* MIDI status pill */}
          <div
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold ${
              midiStatus.connectedDevices.length > 0
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : midiStatus.supported
                  ? "border-slate-200 bg-slate-50 text-slate-600"
                  : "border-amber-200 bg-amber-50 text-amber-700"
            }`}
            title={
              midiStatus.connectedDevices.length > 0
                ? `Đã kết nối: ${midiStatus.connectedDevices.join(", ")}`
                : midiStatus.error || "Chưa cắm đàn MIDI. Có thể dùng bàn phím A–K hoặc phím ảo."
            }
          >
            <Cable className="h-3.5 w-3.5" />
            {midiStatus.connectedDevices.length > 0
              ? `MIDI: ${midiStatus.connectedDevices.length}`
              : midiStatus.supported
                ? "MIDI"
                : "Phím ảo"}
          </div>
        </div>

        {/* Tablet & Mobile Header Action */}
        <div className="flex items-center gap-2 lg:hidden">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
              midiStatus.connectedDevices.length > 0
                ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                : "border-slate-200 bg-slate-50 text-slate-500"
            }`}
            aria-label="Trạng thái Web MIDI"
          >
            <Cable className="h-4 w-4" />
          </div>
          <button
            type="button"
            onClick={() => setMobileToolsOpen(true)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-4 w-4 text-blue-600" />
            Công cụ
          </button>
        </div>
      </header>

      {/* Desktop Smart Tools Sub-bar */}
      <div className="hidden items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-1.5 lg:flex">
        {renderSimplifierControls(false)}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDetectChords}
            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 transition hover:border-purple-300 hover:bg-purple-50 hover:text-purple-700"
          >
            <Sparkles className="h-3.5 w-3.5 text-purple-600" />
            Nhận diện hợp âm
          </button>
          <button
            type="button"
            onClick={handleAutoFinger}
            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
          >
            <Wand2 className="h-3.5 w-3.5 text-emerald-600" />
            Gợi ý ngón (Viterbi)
          </button>
        </div>
      </div>

      {/* Main Studio Stage */}
      <main className="flex min-h-0 flex-1 flex-col gap-2 p-2 sm:p-3">
        {viewMode === "pianoroll" ? (
          <section className="min-h-0 flex-1">
            <PianoRollEditor />
          </section>
        ) : (
          <>
            {viewMode !== "waterfall" && (
              <section
                className={`min-h-0 ${
                  viewMode === "split" ? "flex-[0.42] sm:flex-[0.44]" : "flex-1"
                }`}
              >
                <OsmdViewer score={score} />
              </section>
            )}

            {viewMode !== "sheet" && (
              <section
                className={`relative min-h-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm ${
                  viewMode === "split" ? "flex-[0.58] sm:flex-[0.56]" : "flex-1"
                }`}
              >
                <WaterfallCanvas
                  onVirtualNoteOn={handleNoteOn}
                  onVirtualNoteOff={handleNoteOff}
                  timeDisplayRef={timeDisplayRef}
                  progressRef={progressRef}
                />
                <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-2.5 rounded-lg bg-slate-900/75 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                    Trái
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-blue-400" />
                    Phải
                  </span>
                  <span className="hidden text-slate-400 lg:inline">
                    Phím A–K · Space phát/dừng
                  </span>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Bottom Playback Dock */}
      <footer className="shrink-0 border-t border-slate-200 bg-white px-3 py-2 sm:px-4">
        <div className="mb-1.5 flex items-center gap-2.5">
          <span
            ref={timeDisplayRef}
            className="w-[78px] shrink-0 font-mono text-[11px] font-semibold text-slate-600 sm:w-24 sm:text-xs"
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
            className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-200 accent-blue-600"
            aria-label="Thanh thời gian phát nhạc"
          />
        </div>

        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex min-h-[42px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
              aria-label={isPlaying ? "Tạm dừng" : "Phát nhạc"}
            >
              {isPlaying ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span className="hidden sm:inline">Dừng</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span className="hidden sm:inline">Phát</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={resetPlayback}
              className="inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              aria-label="Về đầu bài"
              title="Về đầu bài"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <select
              value={settings.playbackRate}
              onChange={(e) =>
                updateSettings({ playbackRate: Number(e.target.value) })
              }
              className="h-[42px] shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700"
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
              className={`inline-flex h-[42px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-3 text-xs font-bold transition ${
                settings.playLeftHand
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
              aria-label="Bật tắt tay trái"
            >
              <Hand className="h-3.5 w-3.5" /> L
            </button>

            <button
              type="button"
              onClick={() =>
                updateSettings({ playRightHand: !settings.playRightHand })
              }
              className={`inline-flex h-[42px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-3 text-xs font-bold transition ${
                settings.playRightHand
                  ? "border-blue-300 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
              aria-label="Bật tắt tay phải"
            >
              <Hand className="h-3.5 w-3.5" /> R
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ waitMode: !settings.waitMode })}
              className={`inline-flex h-[42px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition ${
                settings.waitMode
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Chờ phím
            </button>

            <button
              type="button"
              onClick={() =>
                updateSettings({ metronomeEnabled: !settings.metronomeEnabled })
              }
              className={`hidden h-[42px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition sm:inline-flex ${
                settings.metronomeEnabled
                  ? "border-purple-300 bg-purple-50 text-purple-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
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
              className={`hidden h-[42px] shrink-0 cursor-pointer items-center rounded-xl border px-3 text-xs font-semibold transition md:inline-flex ${
                settings.countInBeats === 4
                  ? "border-purple-300 bg-purple-50 text-purple-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Đếm 4
            </button>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() =>
                updateSettings({ loopStartTime: playbackClock.currentTime })
              }
              className="h-[38px] cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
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
              className="h-[38px] cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              B: {formatTime(settings.loopEndTime)}
            </button>
            <button
              type="button"
              onClick={() =>
                updateSettings({ loopEnabled: !settings.loopEnabled })
              }
              className={`inline-flex h-[38px] cursor-pointer items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition ${
                settings.loopEnabled
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Repeat className="h-3.5 w-3.5" /> Lặp
            </button>
            <div className="hidden items-center gap-1.5 pl-1 xl:flex">
              <Volume2 className="h-4 w-4 text-slate-500" />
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
                className="h-1.5 w-20 cursor-pointer accent-blue-600"
                aria-label="Âm lượng"
              />
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile & Tablet Bottom Navigation Bar (≤ 5 items) */}
      <nav
        className="safe-pb grid shrink-0 grid-cols-5 border-t border-slate-200 bg-white px-1 pt-1 lg:hidden"
        aria-label="Chuyển chế độ xem"
      >
        {(
          [
            { id: "split", icon: Columns2, label: "Chia đôi" },
            { id: "waterfall", icon: Waves, label: "Nốt rơi" },
            { id: "sheet", icon: FileMusic, label: "Sheet" },
            { id: "pianoroll", icon: Grid3x3, label: "Sửa nốt" },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = viewMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setViewMode(item.id)}
              className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition ${
                active ? "text-blue-600" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileToolsOpen(true)}
          className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold text-slate-500 hover:text-slate-800"
        >
          <SlidersHorizontal className="h-5 w-5" />
          <span>Công cụ</span>
        </button>
      </nav>

      {/* Mobile / Tablet Tools Drawer (Bottom Sheet) */}
      {mobileToolsOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-slate-900/45 backdrop-blur-xs lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Bảng công cụ luyện tập"
        >
          <div className="safe-pb max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Bài nhạc & Công cụ AI
                </h2>
                <p className="text-xs text-slate-500">
                  Chọn bài, đơn giản hóa, gợi ý ngón và vòng lặp
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileToolsOpen(false)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Đóng bảng công cụ"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5">
              {/* Sample & Import */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-slate-600">
                  Chọn bài mẫu
                </label>
                <select
                  value={SAMPLE_SCORES.some((s) => s.id === score.id) ? score.id : ""}
                  onChange={(e) => {
                    handleSampleChange(e);
                    setMobileToolsOpen(false);
                  }}
                  className="min-h-[44px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800"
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

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <ScoreImporter
                    onScoreLoaded={(s) => {
                      setScore(s);
                      setMobileToolsOpen(false);
                    }}
                    fullWidth
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setMobileToolsOpen(false);
                      setMediaModalOpen(true);
                    }}
                    className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-semibold text-orange-700"
                  >
                    <FileImage className="h-4 w-4" />
                    Tải PDF / Audio (AI)
                  </button>
                </div>
              </div>

              {/* Simplifier */}
              <div className="border-t border-slate-100 pt-4">
                {renderSimplifierControls(true)}
              </div>

              {/* AI Actions */}
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    handleDetectChords();
                    setMobileToolsOpen(false);
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3 text-xs font-semibold text-purple-700"
                >
                  <Sparkles className="h-4 w-4" />
                  Nhận hợp âm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleAutoFinger();
                    setMobileToolsOpen(false);
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700"
                >
                  <Wand2 className="h-4 w-4" />
                  Gợi ý ngón
                </button>
              </div>

              {/* Extra practice toggles for mobile */}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({ metronomeEnabled: !settings.metronomeEnabled })
                    }
                    className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold ${
                      settings.metronomeEnabled
                        ? "border-purple-300 bg-purple-50 text-purple-700"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    <Timer className="h-4 w-4" /> Máy đánh nhịp
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({
                        countInBeats: settings.countInBeats === 4 ? 0 : 4,
                      })
                    }
                    className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border text-xs font-semibold ${
                      settings.countInBeats === 4
                        ? "border-purple-300 bg-purple-50 text-purple-700"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    Đếm ngược 4 phách
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({ loopStartTime: playbackClock.currentTime })
                    }
                    className="min-h-[44px] cursor-pointer rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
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
                    className="min-h-[44px] cursor-pointer rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
                  >
                    B: {formatTime(settings.loopEndTime)}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({ loopEnabled: !settings.loopEnabled })
                    }
                    className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-xl border text-xs font-semibold ${
                      settings.loopEnabled
                        ? "border-amber-300 bg-amber-50 text-amber-800"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" /> Lặp
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <MediaUploadModal
        open={mediaModalOpen}
        onClose={() => setMediaModalOpen(false)}
        onScoreLoaded={setScore}
      />
    </div>
  );
};
