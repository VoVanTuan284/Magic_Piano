import { create } from "zustand";
import type { PianoScore, PracticeSettings } from "@/types/music";
import type { SimplificationLevel } from "@/features/simplifier/scoreSimplifier";
import { getScoreDurationSeconds, recomputeTimes } from "@/lib/musicMath";
import { createOdeToJoySample } from "@/lib/sampleScores";

const MAX_UNDO_HISTORY = 30;

/**
 * Mutable playback clock kept OUTSIDE React state so 60fps requestAnimationFrame
 * updates never trigger React re-renders.
 */
export const playbackClock = {
  currentTime: 0,
  waitingForMidi: false,
  pendingWaitNotes: new Set<number>(),
  pressedNotes: new Set<number>(),
  triggeredNoteIds: new Set<string>(),
  lastMetronomeBeat: -1,
};

interface StudioState {
  originalScore: PianoScore;
  score: PianoScore;
  duration: number;
  isPlaying: boolean;
  countInRemaining: number;
  past: PianoScore[];
  future: PianoScore[];
  simplificationLevel: SimplificationLevel;
  transposeToCAm: boolean;
  maxHandSpanSemitones: number;
  settings: PracticeSettings;
  setScore: (score: PianoScore) => void;
  applyScoreEdit: (nextScore: PianoScore) => void;
  setViewScoreWithoutHistory: (nextScore: PianoScore) => void;
  setSimplificationLevel: (level: SimplificationLevel) => void;
  setTransposeToCAm: (enabled: boolean) => void;
  setMaxHandSpanSemitones: (span: number) => void;
  undo: () => void;
  redo: () => void;
  setIsPlaying: (playing: boolean) => void;
  setCountInRemaining: (beats: number) => void;
  updateSettings: (partial: Partial<PracticeSettings>) => void;
  resetPlayback: () => void;
}

const initialScore = createOdeToJoySample();

export const useStudioStore = create<StudioState>((set) => ({
  originalScore: initialScore,
  score: initialScore,
  duration: getScoreDurationSeconds(initialScore),
  isPlaying: false,
  countInRemaining: 0,
  past: [],
  future: [],
  simplificationLevel: "original",
  transposeToCAm: false,
  maxHandSpanSemitones: 12,
  settings: {
    playbackRate: 1,
    playLeftHand: true,
    playRightHand: true,
    waitMode: false,
    metronomeEnabled: false,
    countInBeats: 0,
    loopEnabled: false,
    loopStartTime: 0,
    loopEndTime: Math.min(8, getScoreDurationSeconds(initialScore)),
    volume: 0.85,
  },
  setScore: (score) => {
    const duration = getScoreDurationSeconds(score);
    playbackClock.currentTime = 0;
    playbackClock.waitingForMidi = false;
    playbackClock.pendingWaitNotes.clear();
    playbackClock.triggeredNoteIds.clear();
    playbackClock.lastMetronomeBeat = -1;
    set((state) => ({
      originalScore: score,
      score,
      duration,
      past: [],
      future: [],
      simplificationLevel: "original",
      isPlaying: false,
      countInRemaining: 0,
      settings: {
        ...state.settings,
        loopStartTime: 0,
        loopEndTime: Math.max(2, Math.min(duration, 10)),
      },
    }));
  },
  applyScoreEdit: (nextScore) => {
    const recomputed = recomputeTimes({
      ...nextScore,
      rawMusicXml: undefined,
    });
    const duration = getScoreDurationSeconds(recomputed);
    set((state) => ({
      past: [...state.past.slice(-(MAX_UNDO_HISTORY - 1)), state.score],
      future: [],
      score: recomputed,
      duration,
    }));
  },
  setViewScoreWithoutHistory: (nextScore) => {
    const duration = getScoreDurationSeconds(nextScore);
    playbackClock.triggeredNoteIds.clear();
    set({ score: nextScore, duration });
  },
  setSimplificationLevel: (simplificationLevel) => set({ simplificationLevel }),
  setTransposeToCAm: (transposeToCAm) => set({ transposeToCAm }),
  setMaxHandSpanSemitones: (maxHandSpanSemitones) => set({ maxHandSpanSemitones }),
  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        future: [state.score, ...state.future.slice(0, MAX_UNDO_HISTORY - 1)],
        score: previous,
        duration: getScoreDurationSeconds(previous),
      };
    }),
  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        past: [...state.past.slice(-(MAX_UNDO_HISTORY - 1)), state.score],
        future: state.future.slice(1),
        score: next,
        duration: getScoreDurationSeconds(next),
      };
    }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setCountInRemaining: (countInRemaining) => set({ countInRemaining }),
  updateSettings: (partial) =>
    set((state) => ({
      settings: { ...state.settings, ...partial },
    })),
  resetPlayback: () => {
    playbackClock.currentTime = 0;
    playbackClock.waitingForMidi = false;
    playbackClock.pendingWaitNotes.clear();
    playbackClock.triggeredNoteIds.clear();
    playbackClock.lastMetronomeBeat = -1;
    set({ isPlaying: false, countInRemaining: 0 });
  },
}));
