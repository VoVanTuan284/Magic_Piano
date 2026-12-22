import type { PianoScore, TempoEvent, TimeSignatureEvent } from "@/types/music";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const BLACK_KEY_MODS = new Set([1, 3, 6, 8, 10]);

export const PIANO_MIN_MIDI = 21; // A0
export const PIANO_MAX_MIDI = 108; // C8

export function isBlackKey(midi: number): boolean {
  return BLACK_KEY_MODS.has(((midi % 12) + 12) % 12);
}

export function midiToNoteName(midi: number): string {
  const octave = Math.floor(midi / 12) - 1;
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  return `${name}${octave}`;
}

export function midiToPitchParts(midi: number): {
  step: string;
  alter: number;
  octave: number;
} {
  const map: Array<{ step: string; alter: number }> = [
    { step: "C", alter: 0 },
    { step: "C", alter: 1 },
    { step: "D", alter: 0 },
    { step: "D", alter: 1 },
    { step: "E", alter: 0 },
    { step: "F", alter: 0 },
    { step: "F", alter: 1 },
    { step: "G", alter: 0 },
    { step: "G", alter: 1 },
    { step: "A", alter: 0 },
    { step: "A", alter: 1 },
    { step: "B", alter: 0 },
  ];
  const entry = map[((midi % 12) + 12) % 12];
  return {
    step: entry.step,
    alter: entry.alter,
    octave: Math.floor(midi / 12) - 1,
  };
}

export function normalizeTempoMap(tempoMap: TempoEvent[]): TempoEvent[] {
  const sorted = [...tempoMap]
    .filter((t) => Number.isFinite(t.tick) && Number.isFinite(t.bpm) && t.bpm > 0)
    .sort((a, b) => a.tick - b.tick);

  if (sorted.length === 0) {
    return [{ tick: 0, bpm: 120 }];
  }
  if (sorted[0].tick > 0) {
    sorted.unshift({ tick: 0, bpm: sorted[0].bpm });
  }
  // Keep latest tempo if duplicate tick exists
  const dedup: TempoEvent[] = [];
  for (const ev of sorted) {
    if (dedup.length > 0 && dedup[dedup.length - 1].tick === ev.tick) {
      dedup[dedup.length - 1] = ev;
    } else {
      dedup.push(ev);
    }
  }
  return dedup;
}

export function tickToSeconds(
  tick: number,
  ppq: number,
  tempoMap: TempoEvent[]
): number {
  const tempos = normalizeTempoMap(tempoMap);
  let seconds = 0;
  for (let i = 0; i < tempos.length; i++) {
    const current = tempos[i];
    const nextTick = i + 1 < tempos.length ? tempos[i + 1].tick : Infinity;
    if (tick <= current.tick) break;
    const segmentEnd = Math.min(tick, nextTick);
    const deltaTicks = Math.max(0, segmentEnd - current.tick);
    seconds += (deltaTicks / ppq) * (60 / current.bpm);
    if (tick <= nextTick) break;
  }
  return seconds;
}

export function getMeasureStartTick(
  measureIndex: number,
  ppq: number,
  timeSignatures: TimeSignatureEvent[]
): number {
  const sigs = [...timeSignatures].sort((a, b) => a.measure - b.measure);
  let currentSig = sigs[0] ?? { measure: 0, numerator: 4, denominator: 4 };
  let tick = 0;
  let sigIdx = 0;

  for (let m = 0; m < measureIndex; m++) {
    while (sigIdx + 1 < sigs.length && sigs[sigIdx + 1].measure <= m) {
      sigIdx++;
      currentSig = sigs[sigIdx];
    }
    const ticksPerMeasure = ppq * currentSig.numerator * (4 / currentSig.denominator);
    tick += ticksPerMeasure;
  }
  return tick;
}

export function getMeasureIndexForTick(
  tick: number,
  ppq: number,
  timeSignatures: TimeSignatureEvent[]
): number {
  const sigs = [...timeSignatures].sort((a, b) => a.measure - b.measure);
  let currentSig = sigs[0] ?? { measure: 0, numerator: 4, denominator: 4 };
  let sigIdx = 0;
  let measure = 0;
  let measureStart = 0;

  while (measure < 10000) {
    while (sigIdx + 1 < sigs.length && sigs[sigIdx + 1].measure <= measure) {
      sigIdx++;
      currentSig = sigs[sigIdx];
    }
    const ticksPerMeasure = ppq * currentSig.numerator * (4 / currentSig.denominator);
    if (tick < measureStart + ticksPerMeasure) {
      return measure;
    }
    measureStart += ticksPerMeasure;
    measure++;
  }
  return measure;
}

/**
 * Single authoritative function to derive startTime, duration, and measureIndex
 * from startTick, durationTick, tempoMap, and timeSignatures.
 */
export function recomputeTimes(score: PianoScore): PianoScore {
  const tempoMap = normalizeTempoMap(score.tempoMap);
  const timeSignatures =
    score.timeSignatures.length > 0
      ? [...score.timeSignatures].sort((a, b) => a.measure - b.measure)
      : [{ measure: 0, numerator: 4, denominator: 4 }];

  const notes = score.notes
    .map((note) => {
      const startTime = tickToSeconds(note.startTick, score.ppq, tempoMap);
      const endTime = tickToSeconds(
        note.startTick + note.durationTick,
        score.ppq,
        tempoMap
      );
      return {
        ...note,
        startTime,
        duration: Math.max(0.01, endTime - startTime),
        measureIndex: getMeasureIndexForTick(
          note.startTick,
          score.ppq,
          timeSignatures
        ),
      };
    })
    .sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);

  return {
    ...score,
    tempoMap,
    timeSignatures,
    notes,
  };
}

export function getScoreDurationSeconds(score: PianoScore): number {
  let maxEnd = 0;
  for (const n of score.notes) {
    const end = n.startTime + n.duration;
    if (end > maxEnd) maxEnd = end;
  }
  return maxEnd;
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function createNoteId(prefix = "n"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Simple hand separation heuristic (beyond a hard C4 split):
 * uses track hint if already clearly separated, otherwise splits around a
 * dynamic pitch threshold (default 60 = C4) while keeping tight chords together.
 */
export function separateHands(
  rawNotes: Array<{ pitch: number; startTick: number }>,
  splitMidi = 60
): Array<"left" | "right"> {
  if (rawNotes.length === 0) return [];
  const result: Array<"left" | "right"> = new Array(rawNotes.length);

  // Group simultaneously struck notes (within 15 ticks tolerance)
  const sortedIndices = rawNotes
    .map((_, i) => i)
    .sort((a, b) => rawNotes[a].startTick - rawNotes[b].startTick || rawNotes[a].pitch - rawNotes[b].pitch);

  let i = 0;
  while (i < sortedIndices.length) {
    const group: number[] = [sortedIndices[i]];
    let j = i + 1;
    while (
      j < sortedIndices.length &&
      Math.abs(rawNotes[sortedIndices[j]].startTick - rawNotes[sortedIndices[i]].startTick) <= 15
    ) {
      group.push(sortedIndices[j]);
      j++;
    }

    const pitches = group.map((idx) => rawNotes[idx].pitch);
    const minP = Math.min(...pitches);
    const maxP = Math.max(...pitches);

    if (group.length === 1) {
      result[group[0]] = rawNotes[group[0]].pitch >= splitMidi ? "right" : "left";
    } else if (maxP < splitMidi) {
      group.forEach((idx) => (result[idx] = "left"));
    } else if (minP >= splitMidi) {
      group.forEach((idx) => (result[idx] = "right"));
    } else {
      // Split group at largest interval gap near middle, falling back to splitMidi
      let bestSplitPitch = splitMidi;
      let bestGap = 0;
      for (let k = 1; k < pitches.length; k++) {
        const gap = pitches[k] - pitches[k - 1];
        if (gap >= 7 && gap > bestGap) {
          bestGap = gap;
          bestSplitPitch = (pitches[k] + pitches[k - 1]) / 2;
        }
      }
      group.forEach((idx) => {
        result[idx] = rawNotes[idx].pitch >= bestSplitPitch ? "right" : "left";
      });
    }

    i = j;
  }

  return result;
}
