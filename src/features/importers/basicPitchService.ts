"use client";

import type { PianoScore } from "@/types/music";
import { timedNoteEventsToPianoScore } from "./noteEventsToScore";

const BASIC_PITCH_SAMPLE_RATE = 22050;
const MAX_CLIENT_AUDIO_SECONDS = 60;
const MODEL_URL = "/basic-pitch-model/model.json";

export interface TranscriptionProgress {
  percent: number; // 0..100
  stage: string;
}

/**
 * Decode an audio file and resample it to 22050 Hz mono Float32Array
 * using OfflineAudioContext (required by `@spotify/basic-pitch`).
 * Safely trims recordings longer than 60 seconds to prevent tab freezes.
 */
async function decodeAndResampleToMono22k(
  file: File
): Promise<{ audioData: Float32Array; originalDuration: number; trimmed: boolean }> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;

  const decodeCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await decodeCtx.decodeAudioData(arrayBuffer);
  } finally {
    await decodeCtx.close().catch(() => {});
  }

  const originalDuration = decoded.duration;
  const targetDuration = Math.min(originalDuration, MAX_CLIENT_AUDIO_SECONDS);
  const trimmed = originalDuration > MAX_CLIENT_AUDIO_SECONDS;
  const targetFrames = Math.max(1, Math.ceil(targetDuration * BASIC_PITCH_SAMPLE_RATE));

  const offlineCtx = new OfflineAudioContext(1, targetFrames, BASIC_PITCH_SAMPLE_RATE);
  const source = offlineCtx.createBufferSource();
  source.buffer = decoded;
  source.connect(offlineCtx.destination);
  source.start(0, 0, targetDuration);

  const rendered = await offlineCtx.startRendering();
  const mono = new Float32Array(rendered.getChannelData(0));
  return { audioData: mono, originalDuration, trimmed };
}

/**
 * Transcribe a short audio file (.mp3 / .wav / .m4a) into a playable `PianoScore`
 * entirely in the browser using `@spotify/basic-pitch` (TF.js).
 */
export async function transcribeAudioWithBasicPitch(
  file: File,
  onProgress: (p: TranscriptionProgress) => void,
  bpm = 120
): Promise<{ score: PianoScore; trimmed: boolean; originalDuration: number }> {
  onProgress({ percent: 5, stage: "Đang giải mã & chuẩn hóa âm thanh (22 kHz mono)..." });
  const { audioData, originalDuration, trimmed } = await decodeAndResampleToMono22k(file);

  onProgress({ percent: 15, stage: "Đang nạp mô hình AI Basic Pitch (TF.js)..." });
  const {
    BasicPitch,
    addPitchBendsToNoteEvents,
    noteFramesToTime,
    outputToNotesPoly,
  } = await import("@spotify/basic-pitch");

  const basicPitch = new BasicPitch(MODEL_URL);

  let frames: number[][] = [];
  let onsets: number[][] = [];
  let contours: number[][] = [];

  await basicPitch.evaluateModel(
    audioData,
    (f, o, c) => {
      frames = f;
      onsets = o;
      contours = c;
    },
    (pct) => {
      // Map model progress 0..1 -> UI 20..88%
      const mapped = Math.round(20 + Math.min(1, Math.max(0, pct)) * 68);
      onProgress({
        percent: mapped,
        stage: `Đang phân tích cao độ & nhịp nốt (${Math.round(pct * 100)}%)...`,
      });
    }
  );

  onProgress({
    percent: 92,
    stage: "Đang tách hai tay, nhận diện hợp âm & gợi ý ngón...",
  });

  const rawNotes = outputToNotesPoly(frames, onsets, 0.5, 0.3, 5);
  const withBends = addPitchBendsToNoteEvents(contours, rawNotes);
  const timedNotes = noteFramesToTime(withBends);

  const cleanTitle = file.name.replace(/\.(mp3|wav|m4a)$/i, "").trim() || "Audio Transcription";

  const score = timedNoteEventsToPianoScore(
    timedNotes.map((n) => ({
      startTimeSeconds: n.startTimeSeconds,
      durationSeconds: n.durationSeconds,
      pitchMidi: n.pitchMidi,
      amplitude: n.amplitude,
    })),
    {
      title: cleanTitle,
      bpm,
    }
  );

  onProgress({ percent: 100, stage: `Hoàn tất! Nhận diện được ${score.notes.length} nốt.` });
  return { score, trimmed, originalDuration };
}
