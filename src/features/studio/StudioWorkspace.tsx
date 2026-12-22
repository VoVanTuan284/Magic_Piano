"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Cable,
  Columns2,
  Hand,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Timer,
  Volume2,
  Waves,
  FileMusic,
} from "lucide-react";
import { formatTime } from "@/lib/musicMath";
import { SAMPLE_SCORES } from "@/lib/sampleScores";
import { playbackClock, useStudioStore } from "@/stores/useStudioStore";
import { useWebMidi } from "@/hooks/useWebMidi";
import { audioEngine } from "@/features/waterfall-player/audioEngine";
import { WaterfallCanvas } from "@/features/waterfall-player/WaterfallCanvas";
import { OsmdViewer } from "@/features/sheet-viewer/OsmdViewer";
import { ScoreImporter } from "@/features/importers/ScoreImporter";

type ViewMode = "split" | "waterfall" | "sheet";

// Computer keyboard fallback mapping (C4 to C5)
const KEYBOARD_MIDI_MAP: Record<string, number> = {
  a: 60, // C4
  w: 61, // C#4
  s: 62, // D4
  e: 63, // D#4
  d: 64, // E4
  f: 65, // F4
  t: 66, // F#4
  g: 67, // G4
  y: 68, // G#4
  h: 69, // A4
  u: 70, // A#4
  j: 71, // B4
  k: 72, // C5
};

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5];

export const StudioWorkspace: React.FC = () => {
  const score = useStudioStore((s) => s.score);
  const duration = useStudioStore((s) => s.duration);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const settings = useStudioStore((s) => s.settings);
  const setScore = useStudioStore((s) => s.setScore);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const setCountInRemaining = useStudioStore((s) => s.setCountInRemaining);
  const updateSettings = useStudioStore((s) => s.updateSettings);
  const resetPlayback = useStudioStore((s) => s.resetPlayback);

  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const timeDisplayRef = useRef<HTMLSpanElement | null>(null);
  const progressRef = useRef<HTMLInputElement | null>(null);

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
    // Mark already-past notes as triggered so seeking forward doesn't burst all old notes
    for (const n of useStudioStore.getState().score.notes) {
      if (n.startTime < clamped - 0.05) {
        playbackClock.triggeredNoteIds.add(n.id);
      }
    }
  }, []);

  // Keyboard shortcuts (Space, ArrowLeft/Right) + computer piano key fallback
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
    if (found) setScore(found.create());
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Top Studio Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/80 px-4 py-2.5 backdrop-blur">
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
            <span className="text-xs font-medium text-zinc-200">{score.title}</span>
            <span className="text-[11px] text-zinc-400">
              {score.composer || "Không rõ tác giả"} · {score.notes.length} nốt ·{" "}
              {Math.round(score.tempoMap[0]?.bpm ?? 120)} BPM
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

          {/* View Mode Toggle */}
          <div className="flex items-center rounded-lg border border-zinc-700 bg-zinc-800 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${
                viewMode === "split" ? "bg-blue-600 text-white" : "text-zinc-300 hover:text-white"
              }`}
              title="Chia đôi Waterfall & Sheet"
            >
              <Columns2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("waterfall")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${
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
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${
                viewMode === "sheet" ? "bg-blue-600 text-white" : "text-zinc-300 hover:text-white"
              }`}
              title="Chỉ xem Sheet (OSMD)"
            >
              <FileMusic className="h-3.5 w-3.5" />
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

      {/* Main Studio Area */}
      <main className="flex min-h-0 flex-1 flex-col gap-2 p-2.5">
        {viewMode !== "waterfall" && (
          <section
            className={`min-h-0 ${viewMode === "split" ? "flex-[0.42]" : "flex-1"}`}
          >
            <OsmdViewer score={score} />
          </section>
        )}

        {viewMode !== "sheet" && (
          <section
            className={`relative min-h-0 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 ${
              viewMode === "split" ? "flex-[0.58]" : "flex-1"
            }`}
          >
            <WaterfallCanvas
              onVirtualNoteOn={handleNoteOn}
              onVirtualNoteOff={handleNoteOff}
              timeDisplayRef={timeDisplayRef}
              progressRef={progressRef}
            />
            {/* Hand color legend */}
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
      </main>

      {/* Bottom Practice Control Dock */}
      <footer className="border-t border-zinc-800 bg-zinc-900/90 px-4 py-2.5">
        {/* Progress Scrubber */}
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

        {/* Practice Controls */}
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

            {/* Speed selector */}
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

            {/* Hand toggles */}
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

            {/* Wait mode */}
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

            {/* Metronome & Count-in */}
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
            {/* A-B Loop controls */}
            <button
              type="button"
              onClick={() =>
                updateSettings({ loopStartTime: playbackClock.currentTime })
              }
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-700"
              title="Đặt điểm A tại vị trí hiện tại"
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
              title="Đặt điểm B tại vị trí hiện tại"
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
              title="Bật/tắt lặp đoạn A–B"
            >
              <Repeat className="h-3.5 w-3.5" /> Lặp
            </button>

            {/* Volume */}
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
    </div>
  );
};
