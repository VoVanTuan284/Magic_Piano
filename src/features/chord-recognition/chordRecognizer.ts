import type { ChordSymbol, PianoScore } from "@/types/music";
import { getMeasureStartTick } from "@/lib/musicMath";

const PITCH_CLASSES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

interface ChordTemplate {
  suffix: string;
  intervals: number[];
  bonus: number;
}

const CHORD_TEMPLATES: ChordTemplate[] = [
  { suffix: "", intervals: [0, 4, 7], bonus: 0.25 }, // Major triad
  { suffix: "m", intervals: [0, 3, 7], bonus: 0.22 }, // Minor triad
  { suffix: "7", intervals: [0, 4, 7, 10], bonus: 0.08 }, // Dominant 7
  { suffix: "maj7", intervals: [0, 4, 7, 11], bonus: 0.05 }, // Major 7
  { suffix: "m7", intervals: [0, 3, 7, 10], bonus: 0.05 }, // Minor 7
  { suffix: "dim", intervals: [0, 3, 6], bonus: 0.0 }, // Diminished
];

function scorePitchClassProfile(
  profile: number[],
  bassPitchClass: number | null,
  root: number,
  template: ChordTemplate
): number {
  const active = new Set(template.intervals.map((i) => (root + i) % 12));
  let matched = 0;
  let penalty = 0;
  let total = 0;

  for (let pc = 0; pc < 12; pc++) {
    const weight = profile[pc];
    if (weight <= 0) continue;
    total += weight;
    if (active.has(pc)) {
      matched += weight;
    } else {
      penalty += weight * 0.55;
    }
  }

  if (total === 0) return -Infinity;
  let score = (matched - penalty) / total + template.bonus;

  // Reward chords whose root matches the lowest sounding bass note
  if (bassPitchClass !== null && bassPitchClass === root) {
    score += 0.35;
  }

  return score;
}

export function detectChordForPitches(
  notes: Array<{ pitch: number; durationTick: number; velocity: number }>
): string | null {
  if (notes.length < 2) return null;

  const profile = new Array<number>(12).fill(0);
  let lowestPitch = Infinity;
  let bassPc: number | null = null;

  for (const n of notes) {
    const pc = ((n.pitch % 12) + 12) % 12;
    const weight = Math.max(1, n.durationTick) * (0.6 + n.velocity / 255);
    profile[pc] += weight;
    if (n.pitch < lowestPitch) {
      lowestPitch = n.pitch;
      bassPc = pc;
    }
  }

  let bestLabel: string | null = null;
  let bestScore = -Infinity;

  for (let root = 0; root < 12; root++) {
    for (const template of CHORD_TEMPLATES) {
      const s = scorePitchClassProfile(profile, bassPc, root, template);
      if (s > bestScore) {
        bestScore = s;
        bestLabel = `${PITCH_CLASSES[root]}${template.suffix}`;
      }
    }
  }

  return bestScore > 0.35 ? bestLabel : null;
}

/**
 * Recognizes chords per measure (or half-measure when subdivisions = 2)
 * using weighted pitch-class profile template matching.
 */
export function recognizeChords(
  score: PianoScore,
  subdivisionsPerMeasure: 1 | 2 = 1
): ChordSymbol[] {
  if (score.notes.length === 0) return [];
  const ppq = score.ppq || 480;
  const sig = score.timeSignatures[0] ?? {
    measure: 0,
    numerator: 4,
    denominator: 4,
  };
  const measureTicks = Math.round(ppq * sig.numerator * (4 / sig.denominator));
  const segTicks = Math.round(measureTicks / subdivisionsPerMeasure);
  const maxTick = score.notes.reduce(
    (m, n) => Math.max(m, n.startTick + n.durationTick),
    0
  );
  const totalMeasures = Math.max(1, Math.ceil(maxTick / measureTicks));

  const result: ChordSymbol[] = [];

  for (let m = 0; m < totalMeasures; m++) {
    const mStart = getMeasureStartTick(m, ppq, score.timeSignatures);
    for (let s = 0; s < subdivisionsPerMeasure; s++) {
      const segStart = mStart + s * segTicks;
      const segEnd = segStart + segTicks;
      const inSeg = score.notes.filter((n) => {
        const nEnd = n.startTick + n.durationTick;
        return n.startTick < segEnd && nEnd > segStart;
      });
      const label = detectChordForPitches(inSeg);
      if (label) {
        // Skip duplicate consecutive identical chord on the same measure
        if (result.length > 0 && result[result.length - 1].symbol === label) {
          continue;
        }
        result.push({ tick: segStart, symbol: label });
      }
    }
  }

  return result;
}
