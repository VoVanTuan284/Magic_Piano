import { describe, expect, it } from "vitest";
import { timedNoteEventsToPianoScore } from "@/features/importers/noteEventsToScore";

describe("timedNoteEventsToPianoScore", () => {
  it("converts Basic Pitch timed events into a playable PianoScore", () => {
    const score = timedNoteEventsToPianoScore(
      [
        { startTimeSeconds: 0.0, durationSeconds: 0.5, pitchMidi: 48, amplitude: 0.8 },
        { startTimeSeconds: 0.0, durationSeconds: 0.5, pitchMidi: 60, amplitude: 0.9 },
        { startTimeSeconds: 0.0, durationSeconds: 0.5, pitchMidi: 64, amplitude: 0.85 },
        { startTimeSeconds: 0.0, durationSeconds: 0.5, pitchMidi: 67, amplitude: 0.88 },
        // Noise event below amplitude threshold -> should be dropped
        { startTimeSeconds: 0.2, durationSeconds: 0.5, pitchMidi: 70, amplitude: 0.05 },
        // Glitch event shorter than min duration -> should be dropped
        { startTimeSeconds: 0.3, durationSeconds: 0.02, pitchMidi: 72, amplitude: 0.9 },
      ],
      { title: "Test Audio", bpm: 120 }
    );

    expect(score.title).toBe("Test Audio");
    expect(score.notes).toHaveLength(4);
    expect(score.notes.filter((n) => n.hand === "left")).toHaveLength(1);
    expect(score.notes.filter((n) => n.hand === "right")).toHaveLength(3);
    expect(score.notes.every((n) => n.finger && n.finger >= 1 && n.finger <= 5)).toBe(true);
    expect(score.notes.every((n) => n.confidence !== undefined)).toBe(true);
    expect(score.chords.length).toBeGreaterThan(0);
    expect(score.chords[0].symbol).toBe("C");
  });

  it("handles empty note events safely", () => {
    const score = timedNoteEventsToPianoScore([], { title: "Silence" });
    expect(score.notes).toHaveLength(0);
    expect(score.chords).toHaveLength(0);
  });
});
