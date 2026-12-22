import { describe, expect, it } from "vitest";
import { Midi } from "@tonejs/midi";
import {
  getMeasureIndexForTick,
  recomputeTimes,
  separateHands,
  tickToSeconds,
} from "@/lib/musicMath";
import {
  parseMidiToPianoScore,
  pianoScoreToMusicXml,
} from "@/services/musicParser";
import { createOdeToJoySample } from "@/lib/sampleScores";

describe("musicMath", () => {
  it("computes seconds across tempo changes accurately", () => {
    const ppq = 480;
    const tempos = [
      { tick: 0, bpm: 120 }, // 0.5s per beat -> 2 beats = 1.0s
      { tick: 960, bpm: 60 }, // 1.0s per beat -> 2 beats = 2.0s
    ];
    expect(tickToSeconds(0, ppq, tempos)).toBeCloseTo(0, 5);
    expect(tickToSeconds(960, ppq, tempos)).toBeCloseTo(1.0, 5);
    expect(tickToSeconds(1920, ppq, tempos)).toBeCloseTo(3.0, 5);
  });

  it("maps ticks to measure index across time signature changes", () => {
    const ppq = 480;
    const sigs = [
      { measure: 0, numerator: 4, denominator: 4 }, // 1920 ticks
      { measure: 1, numerator: 3, denominator: 4 }, // 1440 ticks
    ];
    expect(getMeasureIndexForTick(0, ppq, sigs)).toBe(0);
    expect(getMeasureIndexForTick(1919, ppq, sigs)).toBe(0);
    expect(getMeasureIndexForTick(1920, ppq, sigs)).toBe(1);
    expect(getMeasureIndexForTick(1920 + 1440, ppq, sigs)).toBe(2);
  });

  it("separates hands sensibly around middle C and wide intervals", () => {
    const notes = [
      { pitch: 48, startTick: 0 }, // C3
      { pitch: 55, startTick: 0 }, // G3
      { pitch: 64, startTick: 0 }, // E4
      { pitch: 67, startTick: 0 }, // G4
    ];
    expect(separateHands(notes)).toEqual(["left", "left", "right", "right"]);
  });

  it("recomputes startTime, duration, and measureIndex from ticks", () => {
    const score = createOdeToJoySample();
    const first = score.notes.find((n) => n.id === "r1")!;
    const second = score.notes.find((n) => n.id === "r2")!;
    expect(first.startTime).toBeCloseTo(0, 4);
    expect(second.startTime).toBeCloseTo(60 / 108, 4);
    expect(first.measureIndex).toBe(0);

    const doubled = recomputeTimes({
      ...score,
      tempoMap: [{ tick: 0, bpm: 216 }],
    });
    const firstDoubled = doubled.notes.find((n) => n.id === "r1")!;
    expect(firstDoubled.duration).toBeCloseTo(first.duration / 2, 4);
  });
});

describe("musicParser", () => {
  it("parses a generated MIDI buffer into PianoScore with hand separation", () => {
    const midi = new Midi();
    midi.header.setTempo(120);
    const rh = midi.addTrack();
    rh.name = "Right Hand";
    rh.addNote({ midi: 64, time: 0, duration: 0.5, velocity: 0.8 });
    rh.addNote({ midi: 67, time: 0.5, duration: 0.5, velocity: 0.8 });

    const lh = midi.addTrack();
    lh.name = "Left Hand";
    lh.addNote({ midi: 48, time: 0, duration: 1.0, velocity: 0.7 });

    const bytes = midi.toArray();
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    );

    const score = parseMidiToPianoScore(buffer, "Test Piece.mid");
    expect(score.title).toBe("Test Piece");
    expect(score.notes).toHaveLength(3);
    expect(score.notes.filter((n) => n.hand === "right")).toHaveLength(2);
    expect(score.notes.filter((n) => n.hand === "left")).toHaveLength(1);
    expect(score.notes[0].startTime).toBeCloseTo(0, 2);
  });

  it("exports a valid Grand Staff MusicXML string from PianoScore", () => {
    const score = createOdeToJoySample();
    const xml = pianoScoreToMusicXml(score);
    expect(xml).toContain("<score-partwise");
    expect(xml).toContain("<staves>2</staves>");
    expect(xml).toContain("<work-title>Ode to Joy (Đoạn mẫu)</work-title>");
    expect(xml).toContain("<fingering>");
  });
});
