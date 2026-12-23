import type { PianoScore, ScoreNote } from "@/types/music";
import { createNoteId, recomputeTimes, separateHands } from "@/lib/musicMath";
import { recognizeChords } from "@/features/chord-recognition/chordRecognizer";
import { suggestFingering } from "@/features/fingering/fingeringEngine";

export interface TimedNoteEvent {
  startTimeSeconds: number;
  durationSeconds: number;
  pitchMidi: number;
  amplitude: number;
}

export interface AudioScoreOptions {
  title: string;
  bpm?: number;
  minAmplitude?: number;
  minDurationSeconds?: number;
}

const DEFAULT_PPQ = 480;
const PIANO_MIN = 21;
const PIANO_MAX = 108;

/**
 * Convert timed note events emitted by `@spotify/basic-pitch` into a clean,
 * playable `PianoScore` with hand separation, chord recognition, and fingering.
 */
export function timedNoteEventsToPianoScore(
  events: TimedNoteEvent[],
  options: AudioScoreOptions
): PianoScore {
  const bpm = options.bpm && options.bpm > 0 ? options.bpm : 120;
  const minAmp = options.minAmplitude ?? 0.25;
  const minDur = options.minDurationSeconds ?? 0.08;
  const ticksPerSecond = (bpm / 60) * DEFAULT_PPQ;

  // Filter noise/artifacts and clamp to 88-key piano range
  const filtered = events
    .filter(
      (ev) =>
        Number.isFinite(ev.startTimeSeconds) &&
        Number.isFinite(ev.durationSeconds) &&
        Number.isFinite(ev.pitchMidi) &&
        ev.amplitude >= minAmp &&
        ev.durationSeconds >= minDur &&
        ev.pitchMidi >= PIANO_MIN &&
        ev.pitchMidi <= PIANO_MAX
    )
    .sort((a, b) => a.startTimeSeconds - b.startTimeSeconds || a.pitchMidi - b.pitchMidi);

  if (filtered.length === 0) {
    return recomputeTimes({
      schemaVersion: 1,
      id: createNoteId("amt"),
      title: options.title,
      composer: "Basic Pitch (Beta)",
      ppq: DEFAULT_PPQ,
      tempoMap: [{ tick: 0, bpm }],
      timeSignatures: [{ measure: 0, numerator: 4, denominator: 4 }],
      keySignatures: [{ measure: 0, fifths: 0, mode: "major" }],
      notes: [],
      chords: [],
      pedals: [],
    });
  }

  // Shift piece to start cleanly near tick 0
  const firstStart = filtered[0].startTimeSeconds;
  const baseOffset = firstStart > 0.2 ? firstStart - 0.05 : 0;

  // Quantize gently to 1/16 beat grid so OSMD sheet looks clean
  const gridTicks = DEFAULT_PPQ / 4;

  const rawForHands = filtered.map((ev) => {
    const startSec = Math.max(0, ev.startTimeSeconds - baseOffset);
    const startTick = Math.max(
      0,
      Math.round((startSec * ticksPerSecond) / gridTicks) * gridTicks
    );
    return { pitch: Math.round(ev.pitchMidi), startTick };
  });

  const hands = separateHands(rawForHands);

  const notes: ScoreNote[] = filtered.map((ev, idx) => {
    const durationTick = Math.max(
      gridTicks,
      Math.round((ev.durationSeconds * ticksPerSecond) / gridTicks) * gridTicks
    );
    const velocity = Math.max(
      24,
      Math.min(127, Math.round(45 + Math.min(1, ev.amplitude) * 80))
    );
    const hand = hands[idx];

    return {
      id: createNoteId("a"),
      pitch: rawForHands[idx].pitch,
      startTick: rawForHands[idx].startTick,
      durationTick,
      startTime: 0,
      duration: 0,
      measureIndex: 0,
      voice: hand === "right" ? 1 : 2,
      velocity,
      hand,
      confidence: Math.round(Math.min(1, Math.max(0, ev.amplitude)) * 100) / 100,
    };
  });

  const baseScore = recomputeTimes({
    schemaVersion: 1,
    id: createNoteId("amt"),
    title: options.title,
    composer: "Audio → Sheet (Basic Pitch Beta)",
    ppq: DEFAULT_PPQ,
    tempoMap: [{ tick: 0, bpm }],
    timeSignatures: [{ measure: 0, numerator: 4, denominator: 4 }],
    keySignatures: [{ measure: 0, fifths: 0, mode: "major" }],
    notes,
    chords: [],
    pedals: [],
  });

  const withChords: PianoScore = {
    ...baseScore,
    chords: recognizeChords(baseScore, 1),
  };

  return suggestFingering(withChords, { maxHandSpanSemitones: 12 });
}
