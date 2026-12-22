import type { Finger, Hand, PianoScore, ScoreNote } from "@/types/music";
import { isBlackKey } from "@/lib/musicMath";

export interface FingeringOptions {
  /** Maximum comfortable octave/9th span in semitones (default 12 = octave) */
  maxHandSpanSemitones?: number;
}

const FINGERS: Finger[] = [1, 2, 3, 4, 5];

/**
 * Relative physical comfort span (in semitones) between pairs of fingers
 * for a typical adult hand (scaled gently by maxHandSpanSemitones).
 */
function expectedSpan(f1: Finger, f2: Finger): number {
  const pair = `${Math.min(f1, f2)}-${Math.max(f1, f2)}`;
  const table: Record<string, number> = {
    "1-2": 2.5,
    "1-3": 4.5,
    "1-4": 6.5,
    "1-5": 8.5,
    "2-3": 2.0,
    "2-4": 4.0,
    "2-5": 6.0,
    "3-4": 2.0,
    "3-5": 4.0,
    "4-5": 2.0,
  };
  return table[pair] ?? 3;
}

function transitionCost(
  prevPitch: number,
  prevFinger: Finger,
  nextPitch: number,
  nextFinger: Finger,
  hand: Hand,
  dtSec: number,
  maxSpan: number
): number {
  // Normalize direction so positive = going outward from thumb toward pinky
  const pitchDiff = hand === "right" ? nextPitch - prevPitch : prevPitch - nextPitch;
  const fingerDiff = nextFinger - prevFinger;

  let cost = 0;

  // Same note played consecutively: slight preference to change finger on fast repeats
  if (pitchDiff === 0) {
    return nextFinger === prevFinger ? (dtSec < 0.25 ? 3.5 : 0.8) : 1.2;
  }

  // Span violation penalty
  const scale = maxSpan / 12;
  const maxComfort = (expectedSpan(prevFinger, nextFinger) + 3.5) * scale;
  if (Math.abs(pitchDiff) > maxComfort) {
    cost += (Math.abs(pitchDiff) - maxComfort) * 4.5;
  }

  // Natural same-direction movement
  if (pitchDiff * fingerDiff > 0) {
    const targetSpan = expectedSpan(prevFinger, nextFinger) * scale;
    cost += Math.abs(Math.abs(pitchDiff) - targetSpan) * 0.9;
  } else if (pitchDiff * fingerDiff < 0) {
    // Thumb-under (crossing 1 under 2/3/4) or finger over 1 is allowed and common
    const isThumbCross =
      (prevFinger === 1 && (nextFinger === 2 || nextFinger === 3 || nextFinger === 4)) ||
      (nextFinger === 1 && (prevFinger === 2 || prevFinger === 3 || prevFinger === 4));
    if (isThumbCross && Math.abs(pitchDiff) <= 5) {
      cost += 2.2;
    } else {
      // Awkward crossing (e.g., 5 over 2)
      cost += 9.0 + Math.abs(pitchDiff) * 0.8;
    }
  } else {
    // Same finger jumping to a different pitch
    cost += 3.0 + Math.abs(pitchDiff) * 1.4;
  }

  // Discourage thumb/pinky on black keys during fast passages
  if (isBlackKey(nextPitch) && (nextFinger === 1 || nextFinger === 5)) {
    cost += dtSec < 0.35 ? 3.2 : 1.3;
  }

  // Slight preference for stronger fingers (1,2,3) in general
  if (nextFinger === 4 || nextFinger === 5) {
    cost += 0.15;
  }

  return cost;
}

/**
 * Dynamic Programming (Viterbi) automatic fingering for a single hand's note sequence.
 */
function assignFingersForHand(
  handNotes: ScoreNote[],
  hand: Hand,
  maxSpan: number
): Map<string, Finger> {
  const result = new Map<string, Finger>();
  if (handNotes.length === 0) return result;

  // Group simultaneous notes into chords (within 20 ticks)
  const sorted = [...handNotes].sort(
    (a, b) => a.startTick - b.startTick || a.pitch - b.pitch
  );
  const groups: ScoreNote[][] = [];
  let i = 0;
  while (i < sorted.length) {
    const g: ScoreNote[] = [sorted[i]];
    let j = i + 1;
    while (j < sorted.length && Math.abs(sorted[j].startTick - sorted[i].startTick) <= 20) {
      g.push(sorted[j]);
      j++;
    }
    groups.push(g);
    i = j;
  }

  // Use representative anchor note for Viterbi path (top for RH, bottom for LH)
  const anchors = groups.map((g) => (hand === "right" ? g[g.length - 1] : g[0]));
  const n = anchors.length;

  const dp: number[][] = Array.from({ length: n }, () => new Array(5).fill(Infinity));
  const back: number[][] = Array.from({ length: n }, () => new Array(5).fill(0));

  // Initial costs
  for (let fIdx = 0; fIdx < 5; fIdx++) {
    const finger = FINGERS[fIdx];
    const note = anchors[0];
    dp[0][fIdx] =
      isBlackKey(note.pitch) && (finger === 1 || finger === 5) ? 1.5 : 0.2;
  }

  // Forward pass
  for (let t = 1; t < n; t++) {
    const prev = anchors[t - 1];
    const curr = anchors[t];
    const dtSec = Math.max(0.05, curr.startTime - prev.startTime);

    for (let currIdx = 0; currIdx < 5; currIdx++) {
      const currFinger = FINGERS[currIdx];
      let bestCost = Infinity;
      let bestPrev = 0;

      for (let prevIdx = 0; prevIdx < 5; prevIdx++) {
        const prevFinger = FINGERS[prevIdx];
        const c =
          dp[t - 1][prevIdx] +
          transitionCost(
            prev.pitch,
            prevFinger,
            curr.pitch,
            currFinger,
            hand,
            dtSec,
            maxSpan
          );
        if (c < bestCost) {
          bestCost = c;
          bestPrev = prevIdx;
        }
      }

      dp[t][currIdx] = bestCost;
      back[t][currIdx] = bestPrev;
    }
  }

  // Backtrack best finger path
  let bestLast = 0;
  for (let fIdx = 1; fIdx < 5; fIdx++) {
    if (dp[n - 1][fIdx] < dp[n - 1][bestLast]) {
      bestLast = fIdx;
    }
  }

  const chosenAnchors: Finger[] = new Array(n);
  let cur = bestLast;
  for (let t = n - 1; t >= 0; t--) {
    chosenAnchors[t] = FINGERS[cur];
    cur = back[t][cur];
  }

  // Assign fingers to every note in each chord group
  for (let t = 0; t < n; t++) {
    const group = groups[t];
    if (group.length === 1) {
      result.set(group[0].id, chosenAnchors[t]);
    } else if (hand === "right") {
      // Bottom-to-top -> 1..5
      group.forEach((note, idx) => {
        const f = Math.min(5, Math.max(1, idx + 1)) as Finger;
        result.set(note.id, f);
      });
    } else {
      // Left hand: lowest note gets 5, highest gets 1
      group.forEach((note, idx) => {
        const f = Math.max(1, Math.min(5, 5 - (group.length - 1 - idx))) as Finger;
        result.set(note.id, f);
      });
    }
  }

  return result;
}

/**
 * Run Viterbi automatic fingering suggestion on both hands of a PianoScore.
 */
export function suggestFingering(
  score: PianoScore,
  options: FingeringOptions = {}
): PianoScore {
  const maxSpan = options.maxHandSpanSemitones ?? 12;
  const rhMap = assignFingersForHand(
    score.notes.filter((n) => n.hand === "right"),
    "right",
    maxSpan
  );
  const lhMap = assignFingersForHand(
    score.notes.filter((n) => n.hand === "left"),
    "left",
    maxSpan
  );

  const notes = score.notes.map((n) => ({
    ...n,
    finger: (n.hand === "right" ? rhMap.get(n.id) : lhMap.get(n.id)) ?? n.finger,
  }));

  return {
    ...score,
    notes,
  };
}
