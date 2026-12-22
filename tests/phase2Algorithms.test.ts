import { describe, expect, it } from "vitest";
import { createOdeToJoySample, createArpeggioStudySample } from "@/lib/sampleScores";
import { detectChordForPitches, recognizeChords } from "@/features/chord-recognition/chordRecognizer";
import {
  computePlayabilityMetrics,
  getTransposeOffsetToCAm,
  simplifyPianoScore,
} from "@/features/simplifier/scoreSimplifier";
import { suggestFingering } from "@/features/fingering/fingeringEngine";

describe("chordRecognizer", () => {
  it("identifies common triads accurately", () => {
    expect(
      detectChordForPitches([
        { pitch: 48, durationTick: 480, velocity: 80 }, // C3
        { pitch: 60, durationTick: 480, velocity: 80 }, // C4
        { pitch: 64, durationTick: 480, velocity: 80 }, // E4
        { pitch: 67, durationTick: 480, velocity: 80 }, // G4
      ])
    ).toBe("C");

    expect(
      detectChordForPitches([
        { pitch: 45, durationTick: 480, velocity: 80 }, // A2
        { pitch: 60, durationTick: 480, velocity: 80 }, // C4
        { pitch: 64, durationTick: 480, velocity: 80 }, // E4
      ])
    ).toBe("Am");
  });

  it("produces chord symbols across measures for Arpeggio Study", () => {
    const score = createArpeggioStudySample();
    const chords = recognizeChords(score, 1);
    const labels = chords.map((c) => c.symbol);
    expect(labels[0]).toBe("C");
    expect(labels).toContain("Am");
    expect(labels).toContain("F");
    expect(labels).toContain("G");
  });
});

describe("scoreSimplifier", () => {
  it("reduces note count and difficulty score in Easy mode while keeping RH melody", () => {
    const original = createArpeggioStudySample();
    const origMetrics = computePlayabilityMetrics(original);

    const easy = simplifyPianoScore(original, {
      level: "easy",
      maxHandSpanSemitones: 12,
    });
    const easyMetrics = computePlayabilityMetrics(easy);

    expect(easy.notes.length).toBeLessThan(original.notes.length);
    expect(easyMetrics.nps).toBeLessThanOrEqual(origMetrics.nps);
    expect(easy.notes.some((n) => n.hand === "right")).toBe(true);
    expect(easy.notes.some((n) => n.hand === "left")).toBe(true);
  });

  it("transposes G major (1 sharp) to C major when transposeToCAm is enabled", () => {
    const offset = getTransposeOffsetToCAm(1, "major");
    expect(offset).toBe(5); // G -> C (+5 semitones, or -7)

    const sample = {
      ...createOdeToJoySample(),
      keySignatures: [{ measure: 0, fifths: 1, mode: "major" as const }],
    };
    const transposed = simplifyPianoScore(sample, {
      level: "easy",
      transposeToCAm: true,
    });
    expect(transposed.keySignatures[0].fifths).toBe(0);
    const origFirstRh = sample.notes.find((n) => n.id === "r1")!;
    const transFirstRh = transposed.notes.find((n) => n.id === "r1")!;
    expect(transFirstRh.pitch).toBe(origFirstRh.pitch + 5);
  });

  it("filters notes exceeding hand span in Original mode", () => {
    const original = createOdeToJoySample();
    const wideChordScore = {
      ...original,
      notes: [
        { ...original.notes[0], id: "w1", pitch: 60, startTick: 0, hand: "right" as const },
        { ...original.notes[0], id: "w2", pitch: 76, startTick: 0, hand: "right" as const }, // 16 semitones > 12
      ],
    };
    const filtered = simplifyPianoScore(wideChordScore, {
      level: "original",
      maxHandSpanSemitones: 12,
    });
    // Keeps highest melody note (76), drops far-reaching lower note (60)
    expect(filtered.notes.map((n) => n.pitch)).toEqual([76]);
  });
});

describe("fingeringEngine", () => {
  it("assigns valid fingers (1-5) to every note for both hands", () => {
    const score = createOdeToJoySample();
    const cleared = {
      ...score,
      notes: score.notes.map((n) => ({ ...n, finger: undefined })),
    };
    const fingered = suggestFingering(cleared, { maxHandSpanSemitones: 12 });
    expect(fingered.notes.every((n) => n.finger && n.finger >= 1 && n.finger <= 5)).toBe(true);
  });

  it("prefers smooth ascending fingers on a C major scale fragment", () => {
    const base = createOdeToJoySample();
    const scaleNotes = [60, 62, 64, 65, 67].map((pitch, idx) => ({
      id: `s_${idx}`,
      pitch,
      startTick: idx * 480,
      durationTick: 480,
      startTime: idx * 0.5,
      duration: 0.5,
      measureIndex: 0,
      voice: 1,
      velocity: 80,
      hand: "right" as const,
    }));
    const fingered = suggestFingering({ ...base, notes: scaleNotes });
    const fingers = fingered.notes.map((n) => n.finger!);
    // Strictly increasing fingers 1..5 is optimal for C-D-E-F-G
    expect(fingers).toEqual([1, 2, 3, 4, 5]);
  });
});
