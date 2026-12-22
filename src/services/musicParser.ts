import { Midi } from "@tonejs/midi";
import JSZip from "jszip";
import type {
  KeySignatureEvent,
  PianoScore,
  ScoreNote,
  TempoEvent,
  TimeSignatureEvent,
} from "@/types/music";
import {
  createNoteId,
  getMeasureIndexForTick,
  getMeasureStartTick,
  midiToPitchParts,
  recomputeTimes,
  separateHands,
} from "@/lib/musicMath";

const DEFAULT_PPQ = 480;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function quantizeDurationToType(
  durationTicks: number,
  ppq: number
): { type: string; dots: number } {
  const ratio = durationTicks / ppq;
  if (ratio >= 3.5) return { type: "whole", dots: 0 };
  if (ratio >= 2.5) return { type: "half", dots: 1 };
  if (ratio >= 1.75) return { type: "half", dots: 0 };
  if (ratio >= 1.25) return { type: "quarter", dots: 1 };
  if (ratio >= 0.85) return { type: "quarter", dots: 0 };
  if (ratio >= 0.65) return { type: "eighth", dots: 1 };
  if (ratio >= 0.4) return { type: "eighth", dots: 0 };
  if (ratio >= 0.2) return { type: "16th", dots: 0 };
  return { type: "32nd", dots: 0 };
}

/**
 * Parse a binary MIDI file (.mid / .midi) into a normalized PianoScore.
 */
export function parseMidiToPianoScore(
  buffer: ArrayBuffer,
  title = "Untitled MIDI"
): PianoScore {
  const midi = new Midi(buffer);
  const ppq = midi.header.ppq || DEFAULT_PPQ;

  const tempoMap: TempoEvent[] = midi.header.tempos.map((t) => ({
    tick: Math.max(0, Math.round(t.ticks)),
    bpm: Math.round(t.bpm * 100) / 100,
  }));

  const timeSignatures: TimeSignatureEvent[] = midi.header.timeSignatures.map(
    (ts) => ({
      measure: getMeasureIndexForTick(
        ts.ticks,
        ppq,
        [{ measure: 0, numerator: 4, denominator: 4 }]
      ),
      numerator: ts.timeSignature[0] || 4,
      denominator: ts.timeSignature[1] || 4,
    })
  );

  const keySignatures: KeySignatureEvent[] = midi.header.keySignatures.map(
    (ks) => ({
      measure: getMeasureIndexForTick(
        ks.ticks,
        ppq,
        timeSignatures.length > 0
          ? timeSignatures
          : [{ measure: 0, numerator: 4, denominator: 4 }]
      ),
      fifths: 0,
      mode: ks.scale === "minor" ? "minor" : "major",
    })
  );

  const nonEmptyTracks = midi.tracks.filter((tr) => tr.notes.length > 0);
  const hasTwoPianoTracks = nonEmptyTracks.length === 2;

  // Determine track hand hints when there are exactly two tracks (common for piano MIDI)
  let trackHands: Array<"left" | "right" | null> = nonEmptyTracks.map(() => null);
  if (hasTwoPianoTracks) {
    const avg0 =
      nonEmptyTracks[0].notes.reduce((s, n) => s + n.midi, 0) /
      nonEmptyTracks[0].notes.length;
    const avg1 =
      nonEmptyTracks[1].notes.reduce((s, n) => s + n.midi, 0) /
      nonEmptyTracks[1].notes.length;
    if (avg0 >= avg1) {
      trackHands = ["right", "left"];
    } else {
      trackHands = ["left", "right"];
    }
  }

  const collected: Array<{
    pitch: number;
    startTick: number;
    durationTick: number;
    velocity: number;
    handHint: "left" | "right" | null;
    voice: number;
  }> = [];

  nonEmptyTracks.forEach((track, trackIdx) => {
    const nameLower = (track.name || "").toLowerCase();
    let handHint = trackHands[trackIdx];
    if (nameLower.includes("left") || nameLower.includes("bass") || nameLower === "lh") {
      handHint = "left";
    } else if (
      nameLower.includes("right") ||
      nameLower.includes("treble") ||
      nameLower.includes("melody") ||
      nameLower === "rh"
    ) {
      handHint = "right";
    }

    for (const note of track.notes) {
      collected.push({
        pitch: note.midi,
        startTick: Math.max(0, Math.round(note.ticks)),
        durationTick: Math.max(Math.round(ppq / 16), Math.round(note.durationTicks)),
        velocity: Math.max(1, Math.min(127, Math.round(note.velocity * 127))),
        handHint,
        voice: handHint === "left" ? 2 : 1,
      });
    }
  });

  // Run hand separation heuristic only for notes without a clear track hint
  const heuristicHands = separateHands(collected);

  const notes: ScoreNote[] = collected.map((n, idx) => ({
    id: createNoteId("m"),
    pitch: n.pitch,
    startTick: n.startTick,
    durationTick: n.durationTick,
    startTime: 0,
    duration: 0,
    measureIndex: 0,
    voice: n.voice,
    velocity: n.velocity,
    hand: n.handHint ?? heuristicHands[idx],
  }));

  const cleanTitle = midi.header.name?.trim() || title.replace(/\.(mid|midi)$/i, "");

  return recomputeTimes({
    schemaVersion: 1,
    id: createNoteId("score"),
    title: cleanTitle || "Untitled MIDI",
    ppq,
    tempoMap: tempoMap.length > 0 ? tempoMap : [{ tick: 0, bpm: 120 }],
    timeSignatures:
      timeSignatures.length > 0
        ? timeSignatures
        : [{ measure: 0, numerator: 4, denominator: 4 }],
    keySignatures:
      keySignatures.length > 0
        ? keySignatures
        : [{ measure: 0, fifths: 0, mode: "major" }],
    notes,
    chords: [],
    pedals: [],
  });
}

/**
 * Extract raw MusicXML text from an .mxl compressed archive.
 */
export async function extractMusicXmlFromMxl(buffer: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const containerFile = zip.file("META-INF/container.xml");
  let rootPath: string | null = null;

  if (containerFile) {
    const containerXml = await containerFile.async("text");
    const match = containerXml.match(/full-path="([^"]+)"/);
    if (match) rootPath = match[1];
  }

  if (rootPath && zip.file(rootPath)) {
    return zip.file(rootPath)!.async("text");
  }

  const candidate = Object.keys(zip.files).find(
    (name) =>
      /\.(xml|musicxml)$/i.test(name) && !name.toLowerCase().includes("meta-inf")
  );
  if (!candidate) {
    throw new Error("Không tìm thấy file MusicXML hợp lệ bên trong file .mxl");
  }
  return zip.file(candidate)!.async("text");
}

function pitchElementToMidi(step: string, alter: number, octave: number): number {
  const stepMap: Record<string, number> = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  };
  const base = stepMap[step.toUpperCase()] ?? 0;
  return (octave + 1) * 12 + base + alter;
}

/**
 * Parse a MusicXML string into PianoScore using DOMParser (browser environment).
 */
export function parseMusicXmlToPianoScore(
  xmlText: string,
  fallbackTitle = "Untitled Score"
): PianoScore {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");
  const parseError = doc.querySelector("parsererror");
  if (parseError) {
    throw new Error("File MusicXML không hợp lệ hoặc bị lỗi cú pháp.");
  }

  const title =
    doc.querySelector("work > work-title")?.textContent?.trim() ||
    doc.querySelector("movement-title")?.textContent?.trim() ||
    fallbackTitle.replace(/\.(xml|musicxml|mxl)$/i, "");

  const composer =
    doc.querySelector('identification > creator[type="composer"]')?.textContent?.trim() ||
    undefined;

  const ppq = DEFAULT_PPQ;
  const tempoMap: TempoEvent[] = [];
  const timeSignatures: TimeSignatureEvent[] = [];
  const keySignatures: KeySignatureEvent[] = [];
  const notes: ScoreNote[] = [];

  const parts = Array.from(doc.querySelectorAll("score-partwise > part"));
  parts.forEach((part, partIdx) => {
    let divisions = 1;
    let currentTick = 0;
    const measures = Array.from(part.querySelectorAll(":scope > measure"));

    measures.forEach((measure, measureIdx) => {
      const attrs = measure.querySelector(":scope > attributes");
      if (attrs) {
        const divText = attrs.querySelector("divisions")?.textContent;
        if (divText) {
          const parsedDiv = parseFloat(divText);
          if (Number.isFinite(parsedDiv) && parsedDiv > 0) divisions = parsedDiv;
        }
        const beatsText = attrs.querySelector("time > beats")?.textContent;
        const beatTypeText = attrs.querySelector("time > beat-type")?.textContent;
        if (partIdx === 0 && beatsText && beatTypeText) {
          timeSignatures.push({
            measure: measureIdx,
            numerator: parseInt(beatsText, 10) || 4,
            denominator: parseInt(beatTypeText, 10) || 4,
          });
        }
        const fifthsText = attrs.querySelector("key > fifths")?.textContent;
        const modeText = attrs.querySelector("key > mode")?.textContent;
        if (partIdx === 0 && fifthsText) {
          keySignatures.push({
            measure: measureIdx,
            fifths: parseInt(fifthsText, 10) || 0,
            mode: modeText === "minor" ? "minor" : "major",
          });
        }
      }

      let lastNoteStartTick = currentTick;
      const children = Array.from(measure.children);
      for (const el of children) {
        const tag = el.tagName.toLowerCase();
        if (tag === "sound") {
          const tempoAttr = el.getAttribute("tempo");
          if (partIdx === 0 && tempoAttr) {
            const bpm = parseFloat(tempoAttr);
            if (Number.isFinite(bpm) && bpm > 0) {
              tempoMap.push({ tick: Math.round(currentTick), bpm });
            }
          }
        } else if (tag === "direction") {
          const soundEl = el.querySelector("sound[tempo]");
          if (partIdx === 0 && soundEl) {
            const bpm = parseFloat(soundEl.getAttribute("tempo") || "");
            if (Number.isFinite(bpm) && bpm > 0) {
              tempoMap.push({ tick: Math.round(currentTick), bpm });
            }
          }
        } else if (tag === "backup") {
          const dur = parseFloat(el.querySelector("duration")?.textContent || "0");
          currentTick = Math.max(0, currentTick - (dur / divisions) * ppq);
        } else if (tag === "forward") {
          const dur = parseFloat(el.querySelector("duration")?.textContent || "0");
          currentTick += (dur / divisions) * ppq;
        } else if (tag === "note") {
          const isRest = Boolean(el.querySelector("rest"));
          const isChord = Boolean(el.querySelector("chord"));
          const durDiv = parseFloat(el.querySelector("duration")?.textContent || "0");
          const durationTick = Math.max(
            Math.round(ppq / 16),
            Math.round((durDiv / divisions) * ppq)
          );
          const noteStartTick = isChord ? lastNoteStartTick : currentTick;

          if (!isRest) {
            const step = el.querySelector("pitch > step")?.textContent;
            const alterText = el.querySelector("pitch > alter")?.textContent;
            const octaveText = el.querySelector("pitch > octave")?.textContent;
            if (step && octaveText) {
              const pitch = pitchElementToMidi(
                step,
                alterText ? parseFloat(alterText) : 0,
                parseInt(octaveText, 10)
              );
              const staffText = el.querySelector("staff")?.textContent;
              const staffNum = staffText ? parseInt(staffText, 10) : 1;
              const voiceText = el.querySelector("voice")?.textContent;
              const voice = voiceText ? parseInt(voiceText, 10) : 1;

              const hand: "left" | "right" =
                parts.length >= 2
                  ? partIdx === 0
                    ? "right"
                    : "left"
                  : staffNum >= 2
                    ? "left"
                    : "right";

              const fingerText = el.querySelector(
                "notations > technical > fingering"
              )?.textContent;
              const parsedFinger = fingerText ? parseInt(fingerText, 10) : undefined;
              const finger =
                parsedFinger && parsedFinger >= 1 && parsedFinger <= 5
                  ? (parsedFinger as 1 | 2 | 3 | 4 | 5)
                  : undefined;

              const tieEl = el.querySelector("tie");
              const tieType = tieEl?.getAttribute("type");

              notes.push({
                id: createNoteId("x"),
                pitch,
                startTick: Math.round(noteStartTick),
                durationTick,
                startTime: 0,
                duration: 0,
                measureIndex: measureIdx,
                voice,
                velocity: 84,
                hand,
                finger,
                tie:
                  tieType === "start" || tieType === "stop" ? tieType : undefined,
              });
            }
          }

          if (!isChord) {
            lastNoteStartTick = currentTick;
            currentTick += durationTick;
          }
        }
      }
    });
  });

  return recomputeTimes({
    schemaVersion: 1,
    id: createNoteId("score"),
    title,
    composer,
    ppq,
    tempoMap: tempoMap.length > 0 ? tempoMap : [{ tick: 0, bpm: 120 }],
    timeSignatures:
      timeSignatures.length > 0
        ? timeSignatures
        : [{ measure: 0, numerator: 4, denominator: 4 }],
    keySignatures:
      keySignatures.length > 0
        ? keySignatures
        : [{ measure: 0, fifths: 0, mode: "major" }],
    notes,
    chords: [],
    pedals: [],
    rawMusicXml: xmlText,
  });
}

/**
 * Generate a clean Grand Staff MusicXML string from a PianoScore.
 * Used so OSMD can render MIDI-imported scores and sample scores.
 */
export function pianoScoreToMusicXml(score: PianoScore): string {
  if (score.rawMusicXml) return score.rawMusicXml;

  const ppq = score.ppq || DEFAULT_PPQ;
  const timeSig = score.timeSignatures[0] ?? {
    measure: 0,
    numerator: 4,
    denominator: 4,
  };
  const keySig = score.keySignatures[0] ?? {
    measure: 0,
    fifths: 0,
    mode: "major",
  };
  const initialBpm = score.tempoMap[0]?.bpm ?? 120;
  const measureTicks = Math.round(
    ppq * timeSig.numerator * (4 / timeSig.denominator)
  );

  const maxTick = score.notes.reduce(
    (max, n) => Math.max(max, n.startTick + n.durationTick),
    measureTicks
  );
  const totalMeasures = Math.max(1, Math.ceil(maxTick / measureTicks));

  const noteXmlFor = (
    note: ScoreNote,
    staff: 1 | 2,
    voice: number,
    isChord: boolean,
    durationTick: number
  ) => {
    const { step, alter, octave } = midiToPitchParts(note.pitch);
    const { type, dots } = quantizeDurationToType(durationTick, ppq);
    const dotTags = "<dot/>".repeat(dots);
    const alterTag = alter !== 0 ? `<alter>${alter}</alter>` : "";
    const chordTag = isChord ? "<chord/>" : "";
    const fingeringTag = note.finger
      ? `<notations><technical><fingering>${note.finger}</fingering></technical></notations>`
      : "";
    return `
      <note>
        ${chordTag}
        <pitch>
          <step>${step}</step>
          ${alterTag}
          <octave>${octave}</octave>
        </pitch>
        <duration>${Math.max(1, Math.round(durationTick))}</duration>
        <voice>${voice}</voice>
        <type>${type}</type>
        ${dotTags}
        <staff>${staff}</staff>
        ${fingeringTag}
      </note>`;
  };

  const renderHandMeasure = (
    handNotes: ScoreNote[],
    mStart: number,
    mEnd: number,
    staff: 1 | 2,
    voice: number
  ): string => {
    const sorted = [...handNotes].sort(
      (a, b) => a.startTick - b.startTick || a.pitch - b.pitch
    );
    if (sorted.length === 0) {
      return `
      <note>
        <rest/>
        <duration>${measureTicks}</duration>
        <voice>${voice}</voice>
        <type>whole</type>
        <staff>${staff}</staff>
      </note>`;
    }

    let xml = "";
    let cursor = mStart;
    let i = 0;

    while (i < sorted.length) {
      const noteStart = Math.max(mStart, sorted[i].startTick);
      if (noteStart > cursor) {
        const gap = Math.min(noteStart - cursor, mEnd - cursor);
        if (gap >= Math.round(ppq / 8)) {
          const { type } = quantizeDurationToType(gap, ppq);
          xml += `
      <note>
        <rest/>
        <duration>${Math.round(gap)}</duration>
        <voice>${voice}</voice>
        <type>${type}</type>
        <staff>${staff}</staff>
      </note>`;
        }
        cursor = noteStart;
      }

      // Group simultaneous notes as chord
      const group: ScoreNote[] = [sorted[i]];
      let j = i + 1;
      while (j < sorted.length && Math.abs(sorted[j].startTick - sorted[i].startTick) <= 15) {
        group.push(sorted[j]);
        j++;
      }

      const maxDur = Math.min(
        mEnd - noteStart,
        Math.max(...group.map((g) => g.durationTick))
      );
      const safeDur = Math.max(Math.round(ppq / 8), maxDur);

      group.forEach((n, idx) => {
        xml += noteXmlFor(n, staff, voice, idx > 0, safeDur);
      });

      cursor = noteStart + safeDur;
      i = j;
    }

    if (cursor < mEnd) {
      const tail = mEnd - cursor;
      if (tail >= Math.round(ppq / 8)) {
        const { type } = quantizeDurationToType(tail, ppq);
        xml += `
      <note>
        <rest/>
        <duration>${Math.round(tail)}</duration>
        <voice>${voice}</voice>
        <type>${type}</type>
        <staff>${staff}</staff>
      </note>`;
      }
    }

    return xml;
  };

  let measuresXml = "";
  for (let m = 0; m < totalMeasures; m++) {
    const mStart = getMeasureStartTick(m, ppq, score.timeSignatures);
    const mEnd = mStart + measureTicks;
    const inMeasure = score.notes.filter(
      (n) => n.startTick >= mStart && n.startTick < mEnd
    );
    const rh = inMeasure.filter((n) => n.hand === "right");
    const lh = inMeasure.filter((n) => n.hand === "left");

    const attrsXml =
      m === 0
        ? `
      <attributes>
        <divisions>${ppq}</divisions>
        <key><fifths>${keySig.fifths}</fifths><mode>${keySig.mode}</mode></key>
        <time><beats>${timeSig.numerator}</beats><beat-type>${timeSig.denominator}</beat-type></time>
        <staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef>
      </attributes>
      <direction placement="above">
        <direction-type>
          <metronome>
            <beat-unit>quarter</beat-unit>
            <per-minute>${Math.round(initialBpm)}</per-minute>
          </metronome>
        </direction-type>
        <sound tempo="${Math.round(initialBpm)}"/>
      </direction>`
        : "";

    measuresXml += `
    <measure number="${m + 1}">
      ${attrsXml}
      ${renderHandMeasure(rh, mStart, mEnd, 1, 1)}
      <backup><duration>${measureTicks}</duration></backup>
      ${renderHandMeasure(lh, mStart, mEnd, 2, 2)}
    </measure>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work>
    <work-title>${escapeXml(score.title)}</work-title>
  </work>
  <identification>
    <creator type="composer">${escapeXml(score.composer || "PianoAI Studio")}</creator>
  </identification>
  <part-list>
    <score-part id="P1">
      <part-name>Piano</part-name>
    </score-part>
  </part-list>
  <part id="P1">${measuresXml}
  </part>
</score-partwise>`;
}

/**
 * Convenience helper to parse a user-uploaded File (.mid, .midi, .xml, .musicxml, .mxl).
 */
export async function parseUploadedScoreFile(file: File): Promise<PianoScore> {
  const maxBytes = 5 * 1024 * 1024; // 5 MB limit per PROJECT_SPEC.md
  if (file.size > maxBytes) {
    throw new Error("File vượt quá giới hạn 5 MB cho phép ở giai đoạn MVP.");
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const buffer = await file.arrayBuffer();

  if (ext === "mid" || ext === "midi") {
    return parseMidiToPianoScore(buffer, file.name);
  }
  if (ext === "xml" || ext === "musicxml") {
    const text = new TextDecoder("utf-8").decode(buffer);
    return parseMusicXmlToPianoScore(text, file.name);
  }
  if (ext === "mxl") {
    const xmlText = await extractMusicXmlFromMxl(buffer);
    return parseMusicXmlToPianoScore(xmlText, file.name);
  }

  throw new Error(
    "Định dạng file chưa được hỗ trợ. Vui lòng chọn .mid, .midi, .xml, .musicxml hoặc .mxl."
  );
}
