export type Hand = "left" | "right";
export type Finger = 1 | 2 | 3 | 4 | 5;
export type TieType = "start" | "stop" | "continue";
export type KeyMode = "major" | "minor";
export type PedalType = "sustain" | "sostenuto" | "una_corda";

export interface TempoEvent {
  tick: number;
  bpm: number;
}

export interface TimeSignatureEvent {
  measure: number;
  numerator: number;
  denominator: number;
}

export interface KeySignatureEvent {
  measure: number;
  fifths: number; // -7..7
  mode: KeyMode;
}

export interface TupletInfo {
  actualNotes: number;
  normalNotes: number;
}

export interface ScoreNote {
  id: string;
  pitch: number; // MIDI 0..127
  startTick: number;
  durationTick: number;
  /** Computed from tempoMap by recomputeTimes() */
  startTime: number;
  /** Computed from tempoMap by recomputeTimes() */
  duration: number;
  measureIndex: number;
  voice: number;
  velocity: number; // 0..127
  hand: Hand;
  finger?: Finger;
  tie?: TieType;
  tuplet?: TupletInfo;
  confidence?: number; // 0..1 for AI-recognized notes
}

export interface ChordSymbol {
  tick: number;
  symbol: string;
}

export interface PedalEvent {
  startTick: number;
  endTick: number;
  type: PedalType;
}

export interface PianoScore {
  schemaVersion: 1;
  id: string;
  title: string;
  composer?: string;
  ppq: number; // ticks per quarter note
  tempoMap: TempoEvent[];
  timeSignatures: TimeSignatureEvent[];
  keySignatures: KeySignatureEvent[];
  notes: ScoreNote[];
  chords: ChordSymbol[];
  pedals: PedalEvent[];
  /** Optional raw MusicXML string when imported directly from XML/MXL for highest fidelity OSMD rendering */
  rawMusicXml?: string;
}

export interface PracticeSettings {
  playbackRate: number; // 0.25..1.5
  playLeftHand: boolean;
  playRightHand: boolean;
  waitMode: boolean;
  metronomeEnabled: boolean;
  countInBeats: number; // 0 or 4
  loopEnabled: boolean;
  loopStartTime: number;
  loopEndTime: number;
  volume: number; // 0..1
}

export interface StorageRecordMeta {
  id: string;
  title: string;
  composer?: string;
  updatedAt: number;
  noteCount: number;
}

export type AIJobKind = "omr" | "amt";
export type AIJobStatus = "pending" | "processing" | "completed" | "failed";

export interface AIJobResult {
  jobId: string;
  kind: AIJobKind;
  status: AIJobStatus;
  progressMessage: string;
  score?: PianoScore;
  error?: string;
}
