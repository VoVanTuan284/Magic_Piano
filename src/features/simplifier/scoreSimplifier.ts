import type { PianoScore, ScoreNote } from "@/types/music";
import {
  createNoteId,
  getMeasureStartTick,
  getScoreDurationSeconds,
  recomputeTimes,
} from "@/lib/musicMath";
import { recognizeChords } from "@/features/chord-recognition/chordRecognizer";

export type SimplificationLevel = "easy" | "intermediate" | "original";

export interface SimplifyOptions {
  level: SimplificationLevel;
  /** Maximum comfortable hand span in semitones (12 = octave, 14 = 9th) */
  maxHandSpanSemitones?: number;
  /** Optional toggle: transpose to C major / A minor when level is "easy" */
  transposeToCAm?: boolean;
}

export interface PlayabilityMetrics {
  /** Notes per second (average density) */
  nps: number;
  /** Average semitone jump between consecutive melody notes */
  avgMelodyJump: number;
  /** Normalized difficulty score 0..100 */
  difficultyScore: number;
}

/**
 * Compute semitone shift needed to transpose a key signature (fifths + mode)
 * to C major / A minor (0 fifths).
 */
export function getTransposeOffsetToCAm(
  fifths: number,
  mode: "major" | "minor"
): number {
  // Circle of fifths pitch class for major key: (fifths * 7) mod 12
  const majorPc = ((fifths * 7) % 12 + 12) % 12;
  // For minor mode, the relative minor tonic is (majorPc + 9) mod 12;
  // shifting relative major to C also shifts relative minor to A.
  void mode;
  let shift = -majorPc;
  // Keep transposition within [-6, +5] semitones for minimal range distortion
  while (shift < -6) shift += 12;
  while (shift > 5) shift -= 12;
  return shift;
}

/**
 * Clamp notes inside simultaneous hand chords so no chord exceeds maxHandSpanSemitones.
 * Always preserves the outer melody note (highest for RH, lowest for LH).
 */
function filterByHandSpan(
  notes: ScoreNote[],
  maxSpan: number
): ScoreNote[] {
  const result: ScoreNote[] = [];
  const grouped = new Map<string, ScoreNote[]>();

  for (const n of notes) {
    const bucket = `${n.hand}_${Math.round(n.startTick / 20)}`;
    const arr = grouped.get(bucket);
    if (arr) arr.push(n);
    else grouped.set(bucket, [n]);
  }

  for (const group of grouped.values()) {
    if (group.length <= 1) {
      result.push(...group);
      continue;
    }
    const sorted = [...group].sort((a, b) => a.pitch - b.pitch);
    const hand = sorted[0].hand;
    if (hand === "right") {
      // Protect highest (melody) note
      const top = sorted[sorted.length - 1];
      result.push(top);
      for (let i = sorted.length - 2; i >= 0; i--) {
        if (top.pitch - sorted[i].pitch <= maxSpan) {
          result.push(sorted[i]);
        }
      }
    } else {
      // Protect lowest (bass) note
      const bottom = sorted[0];
      result.push(bottom);
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].pitch - bottom.pitch <= maxSpan) {
          result.push(sorted[i]);
        }
      }
    }
  }

  return result;
}

/**
 * Skyline melody extraction: keeps the highest pitch at each onset cluster.
 */
function extractSkylineMelody(rhNotes: ScoreNote[], keepHarmony = false): ScoreNote[] {
  const sorted = [...rhNotes].sort(
    (a, b) => a.startTick - b.startTick || b.pitch - a.pitch
  );
  const out: ScoreNote[] = [];
  let i = 0;

  while (i < sorted.length) {
    const cluster: ScoreNote[] = [sorted[i]];
    let j = i + 1;
    while (j < sorted.length && Math.abs(sorted[j].startTick - sorted[i].startTick) <= 20) {
      cluster.push(sorted[j]);
      j++;
    }
    // Always keep highest note (melody)
    out.push({ ...cluster[0] });
    if (keepHarmony && cluster.length >= 2) {
      // Keep one main harmony note (prefer closest comfortable interval below melody)
      const second = cluster[1];
      if (cluster[0].pitch - second.pitch <= 12) {
        out.push({ ...second });
      }
    }
    i = j;
  }

  return out;
}

/**
 * Compute Playability metrics (NPS, average melody jump, difficulty score 0..100).
 */
export function computePlayabilityMetrics(score: PianoScore): PlayabilityMetrics {
  const dur = Math.max(1, getScoreDurationSeconds(score));
  const nps = Math.round((score.notes.length / dur) * 100) / 100;

  const rh = score.notes
    .filter((n) => n.hand === "right")
    .sort((a, b) => a.startTick - b.startTick || b.pitch - a.pitch);

  // One representative top note per beat cluster
  const melody: number[] = [];
  let lastTick = -100;
  for (const n of rh) {
    if (n.startTick - lastTick > 20) {
      melody.push(n.pitch);
      lastTick = n.startTick;
    }
  }

  let jumpSum = 0;
  for (let i = 1; i < melody.length; i++) {
    jumpSum += Math.abs(melody[i] - melody[i - 1]);
  }
  const avgMelodyJump =
    melody.length > 1
      ? Math.round((jumpSum / (melody.length - 1)) * 100) / 100
      : 0;

  const difficultyScore = Math.min(
    100,
    Math.round(nps * 10 + avgMelodyJump * 4.5)
  );

  return { nps, avgMelodyJump, difficultyScore };
}

/**
 * Simplify a PianoScore into Easy / Intermediate / Original level.
 * Returns a brand-new score with recomputed times and chords.
 */
export function simplifyPianoScore(
  original: PianoScore,
  options: SimplifyOptions
): PianoScore {
  const maxSpan = options.maxHandSpanSemitones ?? 12;
  const ppq = original.ppq || 480;
  const sig = original.timeSignatures[0] ?? {
    measure: 0,
    numerator: 4,
    denominator: 4,
  };
  const measureTicks = Math.round(ppq * sig.numerator * (4 / sig.denominator));

  let workingNotes: ScoreNote[];

  if (options.level === "original") {
    workingNotes = filterByHandSpan(
      original.notes.map((n) => ({ ...n })),
      maxSpan
    );
  } else if (options.level === "easy") {
    // 1. Protect RH melody via Skyline
    const rhMelody = extractSkylineMelody(
      original.notes.filter((n) => n.hand === "right"),
      false
    );

    // 2. Simplify LH to one bass note per measure (or sustained root on beat 1)
    const lhNotes = original.notes.filter((n) => n.hand === "left");
    const lhByMeasure = new Map<number, ScoreNote[]>();
    for (const n of lhNotes) {
      const m = Math.floor(n.startTick / measureTicks);
      const arr = lhByMeasure.get(m);
      if (arr) arr.push(n);
      else lhByMeasure.set(m, [n]);
    }

    const simplifiedLh: ScoreNote[] = [];
    for (const [mIdx, barNotes] of lhByMeasure.entries()) {
      const mStart = getMeasureStartTick(mIdx, ppq, original.timeSignatures);
      const lowest = [...barNotes].sort((a, b) => a.pitch - b.pitch)[0];
      simplifiedLh.push({
        ...lowest,
        id: createNoteId("lh"),
        startTick: mStart,
        durationTick: measureTicks,
        hand: "left",
        voice: 2,
      });
    }

    workingNotes = filterByHandSpan([...rhMelody, ...simplifiedLh], maxSpan);
  } else {
    // Intermediate: RH keeps melody + main harmony; LH keeps notes on strong beats (1, 3)
    const rh = extractSkylineMelody(
      original.notes.filter((n) => n.hand === "right"),
      true
    );

    const strongBeatTicks = new Set<number>([0]);
    if (sig.numerator >= 4) {
      strongBeatTicks.add(Math.round(measureTicks / 2));
    }

    const lhNotes = original.notes.filter((n) => n.hand === "left");
    const lhBuckets = new Map<string, ScoreNote[]>();
    for (const n of lhNotes) {
      const m = Math.floor(n.startTick / measureTicks);
      const beatInBar = n.startTick - m * measureTicks;
      // Snap to nearest strong beat
      let bestBeat = 0;
      let bestDist = Infinity;
      for (const sb of strongBeatTicks) {
        const d = Math.abs(beatInBar - sb);
        if (d < bestDist) {
          bestDist = d;
          bestBeat = sb;
        }
      }
      const key = `${m}_${bestBeat}`;
      const arr = lhBuckets.get(key);
      if (arr) arr.push(n);
      else lhBuckets.set(key, [n]);
    }

    const halfMeasureDur = Math.round(
      measureTicks / Math.max(1, strongBeatTicks.size)
    );
    const simplifiedLh: ScoreNote[] = [];
    for (const [key, notesInBeat] of lhBuckets.entries()) {
      const [mStr, beatStr] = key.split("_");
      const targetTick = Number(mStr) * measureTicks + Number(beatStr);
      const lowest = [...notesInBeat].sort((a, b) => a.pitch - b.pitch)[0];
      simplifiedLh.push({
        ...lowest,
        id: createNoteId("lh"),
        startTick: targetTick,
        durationTick: halfMeasureDur,
        hand: "left",
        voice: 2,
      });
    }

    workingNotes = filterByHandSpan([...rh, ...simplifiedLh], maxSpan);
  }

  // Optional Transpose to C major / A minor (for Easy mode)
  let keySignatures = [...original.keySignatures];
  if (options.level === "easy" && options.transposeToCAm) {
    const ks = original.keySignatures[0] ?? {
      measure: 0,
      fifths: 0,
      mode: "major" as const,
    };
    const shift = getTransposeOffsetToCAm(ks.fifths, ks.mode);
    if (shift !== 0) {
      workingNotes = workingNotes.map((n) => ({
        ...n,
        pitch: Math.max(21, Math.min(108, n.pitch + shift)),
      }));
      keySignatures = [{ measure: 0, fifths: 0, mode: ks.mode }];
    }
  }

  const nextScore = recomputeTimes({
    ...original,
    keySignatures,
    notes: workingNotes,
    // Drop rawMusicXml so OSMD renders the simplified version cleanly
    rawMusicXml: undefined,
  });

  return {
    ...nextScore,
    chords: recognizeChords(nextScore, 1),
  };
}
