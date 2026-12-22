import type { PianoScore, ScoreNote } from "@/types/music";
import { recomputeTimes } from "@/lib/musicMath";

function makeNote(
  id: string,
  pitch: number,
  beatStart: number,
  beatDuration: number,
  hand: "left" | "right",
  finger?: 1 | 2 | 3 | 4 | 5,
  velocity = 84
): ScoreNote {
  const ppq = 480;
  return {
    id,
    pitch,
    startTick: Math.round(beatStart * ppq),
    durationTick: Math.round(beatDuration * ppq),
    startTime: 0,
    duration: 0,
    measureIndex: 0,
    voice: hand === "right" ? 1 : 2,
    velocity,
    hand,
    finger,
  };
}

/**
 * Built-in sample 1: Ode to Joy (public domain excerpt, 8 measures, C major, 4/4)
 */
export function createOdeToJoySample(): PianoScore {
  const notes: ScoreNote[] = [
    // Right hand melody
    makeNote("r1", 64, 0, 1, "right", 3),
    makeNote("r2", 64, 1, 1, "right", 3),
    makeNote("r3", 65, 2, 1, "right", 4),
    makeNote("r4", 67, 3, 1, "right", 5),
    makeNote("r5", 67, 4, 1, "right", 5),
    makeNote("r6", 65, 5, 1, "right", 4),
    makeNote("r7", 64, 6, 1, "right", 3),
    makeNote("r8", 62, 7, 1, "right", 2),
    makeNote("r9", 60, 8, 1, "right", 1),
    makeNote("r10", 60, 9, 1, "right", 1),
    makeNote("r11", 62, 10, 1, "right", 2),
    makeNote("r12", 64, 11, 1, "right", 3),
    makeNote("r13", 64, 12, 1.5, "right", 3),
    makeNote("r14", 62, 13.5, 0.5, "right", 2),
    makeNote("r15", 62, 14, 2, "right", 2),
    // Repeat phrase
    makeNote("r16", 64, 16, 1, "right", 3),
    makeNote("r17", 64, 17, 1, "right", 3),
    makeNote("r18", 65, 18, 1, "right", 4),
    makeNote("r19", 67, 19, 1, "right", 5),
    makeNote("r20", 67, 20, 1, "right", 5),
    makeNote("r21", 65, 21, 1, "right", 4),
    makeNote("r22", 64, 22, 1, "right", 3),
    makeNote("r23", 62, 23, 1, "right", 2),
    makeNote("r24", 60, 24, 1, "right", 1),
    makeNote("r25", 60, 25, 1, "right", 1),
    makeNote("r26", 62, 26, 1, "right", 2),
    makeNote("r27", 64, 27, 1, "right", 3),
    makeNote("r28", 62, 28, 1.5, "right", 2),
    makeNote("r29", 60, 29.5, 0.5, "right", 1),
    makeNote("r30", 60, 30, 2, "right", 1),

    // Left hand simple bass + chords
    makeNote("l1", 48, 0, 2, "left", 5, 70),
    makeNote("l2", 55, 0, 2, "left", 1, 60),
    makeNote("l3", 48, 2, 2, "left", 5, 70),
    makeNote("l4", 55, 2, 2, "left", 1, 60),

    makeNote("l5", 43, 4, 2, "left", 5, 70),
    makeNote("l6", 55, 4, 2, "left", 1, 60),
    makeNote("l7", 43, 6, 2, "left", 5, 70),
    makeNote("l8", 53, 6, 2, "left", 2, 60),

    makeNote("l9", 48, 8, 2, "left", 5, 70),
    makeNote("l10", 52, 8, 2, "left", 3, 60),
    makeNote("l11", 48, 10, 2, "left", 5, 70),
    makeNote("l12", 55, 10, 2, "left", 1, 60),

    makeNote("l13", 43, 12, 4, "left", 5, 70),
    makeNote("l14", 50, 12, 4, "left", 2, 60),

    makeNote("l15", 48, 16, 2, "left", 5, 70),
    makeNote("l16", 55, 16, 2, "left", 1, 60),
    makeNote("l17", 48, 18, 2, "left", 5, 70),
    makeNote("l18", 55, 18, 2, "left", 1, 60),

    makeNote("l19", 43, 20, 2, "left", 5, 70),
    makeNote("l20", 55, 20, 2, "left", 1, 60),
    makeNote("l21", 43, 22, 2, "left", 5, 70),
    makeNote("l22", 53, 22, 2, "left", 2, 60),

    makeNote("l23", 48, 24, 2, "left", 5, 70),
    makeNote("l24", 52, 24, 2, "left", 3, 60),
    makeNote("l25", 45, 26, 2, "left", 4, 70),
    makeNote("l26", 52, 26, 2, "left", 1, 60),

    makeNote("l27", 43, 28, 2, "left", 5, 70),
    makeNote("l28", 53, 28, 2, "left", 1, 60),
    makeNote("l29", 48, 30, 2, "left", 5, 72),
    makeNote("l30", 52, 30, 2, "left", 3, 62),
    makeNote("l31", 55, 30, 2, "left", 1, 62),
  ];

  return recomputeTimes({
    schemaVersion: 1,
    id: "sample-ode-to-joy",
    title: "Ode to Joy (Đoạn mẫu)",
    composer: "L. v. Beethoven",
    ppq: 480,
    tempoMap: [{ tick: 0, bpm: 108 }],
    timeSignatures: [{ measure: 0, numerator: 4, denominator: 4 }],
    keySignatures: [{ measure: 0, fifths: 0, mode: "major" }],
    notes,
    chords: [
      { tick: 0, symbol: "C" },
      { tick: 4 * 480, symbol: "G" },
      { tick: 8 * 480, symbol: "C" },
      { tick: 12 * 480, symbol: "G" },
      { tick: 16 * 480, symbol: "C" },
      { tick: 20 * 480, symbol: "G" },
      { tick: 24 * 480, symbol: "C" },
      { tick: 26 * 480, symbol: "Am" },
      { tick: 28 * 480, symbol: "G7" },
      { tick: 30 * 480, symbol: "C" },
    ],
    pedals: [
      { startTick: 0, endTick: 4 * 480, type: "sustain" },
      { startTick: 8 * 480, endTick: 12 * 480, type: "sustain" },
    ],
  });
}

/**
 * Built-in sample 2: C Major Broken Chords Study (good for practicing both hands)
 */
export function createArpeggioStudySample(): PianoScore {
  const progression = [
    { root: 48, lh: [48, 55, 52, 55], rh: [60, 64, 67, 72], symbol: "C" },
    { root: 45, lh: [45, 52, 48, 52], rh: [60, 64, 69, 72], symbol: "Am" },
    { root: 41, lh: [41, 48, 45, 48], rh: [60, 65, 69, 72], symbol: "F" },
    { root: 43, lh: [43, 50, 47, 50], rh: [59, 62, 67, 71], symbol: "G" },
  ];

  const notes: ScoreNote[] = [];
  const chords: Array<{ tick: number; symbol: string }> = [];

  progression.forEach((bar, barIdx) => {
    const barBeat = barIdx * 4;
    chords.push({ tick: barBeat * 480, symbol: bar.symbol });
    bar.lh.forEach((p, i) => {
      notes.push(
        makeNote(
          `al_${barIdx}_${i}`,
          p,
          barBeat + i,
          0.95,
          "left",
          i === 0 ? 5 : i === 1 ? 1 : 3,
          72
        )
      );
    });
    bar.rh.forEach((p, i) => {
      notes.push(
        makeNote(
          `ar_${barIdx}_${i}`,
          p,
          barBeat + i * 0.5,
          0.45,
          "right",
          (i + 1) as 1 | 2 | 3 | 4,
          86
        )
      );
      notes.push(
        makeNote(
          `ar2_${barIdx}_${i}`,
          bar.rh[3 - i],
          barBeat + 2 + i * 0.5,
          0.45,
          "right",
          (4 - i) as 1 | 2 | 3 | 4,
          82
        )
      );
    });
  });

  // Final tonic chord
  notes.push(makeNote("end_l", 48, 16, 4, "left", 5, 76));
  notes.push(makeNote("end_r1", 60, 16, 4, "right", 1, 86));
  notes.push(makeNote("end_r2", 64, 16, 4, "right", 3, 82));
  notes.push(makeNote("end_r3", 67, 16, 4, "right", 5, 86));
  chords.push({ tick: 16 * 480, symbol: "C" });

  return recomputeTimes({
    schemaVersion: 1,
    id: "sample-arpeggio-study",
    title: "Luyện Rải Hợp Âm (C–Am–F–G)",
    composer: "PianoAI Studio",
    ppq: 480,
    tempoMap: [{ tick: 0, bpm: 96 }],
    timeSignatures: [{ measure: 0, numerator: 4, denominator: 4 }],
    keySignatures: [{ measure: 0, fifths: 0, mode: "major" }],
    notes,
    chords,
    pedals: progression.map((_, idx) => ({
      startTick: idx * 4 * 480,
      endTick: (idx + 1) * 4 * 480,
      type: "sustain" as const,
    })),
  });
}

export const SAMPLE_SCORES = [
  { id: "sample-ode-to-joy", label: "Ode to Joy (Đoạn mẫu)", create: createOdeToJoySample },
  {
    id: "sample-arpeggio-study",
    label: "Luyện Rải Hợp Âm (C–Am–F–G)",
    create: createArpeggioStudySample,
  },
];
