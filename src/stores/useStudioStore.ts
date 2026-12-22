import { create } from "zustand";
import type { PianoScore, PracticeSettings } from "@/types/music";
import { getScoreDurationSeconds } from "@/lib/musicMath";
import { createOdeToJoySample } from "@/lib/sampleScores";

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
  score: PianoScore;
  duration: number;
  isPlaying: boolean;
  countInRemaining: number;
  settings: PracticeSettings;
  setScore: (score: PianoScore) => void;
  setIsPlaying: (playing: boolean) => void;
  setCountInRemaining: (beats: number) => void;
  updateSettings: (partial: Partial<PracticeSettings>) => void;
  resetPlayback: () => void;
}

const initialScore = createOdeToJoySample();

export const useStudioStore = create<StudioState>((set) => ({
  score: initialScore,
  duration: getScoreDurationSeconds(initialScore),
  isPlaying: false,
  countInRemaining: 0,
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
      score,
      duration,
      isPlaying: false,
      countInRemaining: 0,
      settings: {
        ...state.settings,
        loopStartTime: 0,
        loopEndTime: Math.max(2, Math.min(duration, 10)),
      },
    }));
  },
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
