"use client";

import { useEffect, useState } from "react";

export interface WebMidiStatus {
  supported: boolean;
  connectedDevices: string[];
  error?: string;
}

interface MidiCallbacks {
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
}

/**
 * Connects to hardware digital pianos via Web MIDI API (requires HTTPS in production).
 * Safely reports `supported: false` on Safari/iOS/mobile so UI shows virtual keyboard fallback.
 */
export function useWebMidi({ onNoteOn, onNoteOff }: MidiCallbacks): WebMidiStatus {
  const [status, setStatus] = useState<WebMidiStatus>({
    supported: false,
    connectedDevices: [],
  });

  useEffect(() => {
    if (typeof navigator === "undefined" || !("requestMIDIAccess" in navigator)) {
      setStatus({
        supported: false,
        connectedDevices: [],
        error:
          "Trình duyệt không hỗ trợ Web MIDI API (Safari/iOS/mobile). Bạn có thể dùng bàn phím máy tính hoặc nhấn trực tiếp phím ảo trên màn hình.",
      });
      return;
    }

    let midiAccess: MIDIAccess | null = null;
    let cancelled = false;

    const handleMessage = (event: MIDIMessageEvent) => {
      const data = event.data;
      if (!data || data.length < 2) return;
      const command = data[0] & 0xf0;
      const note = data[1];
      const velocity = data.length > 2 ? data[2] : 0;

      if (command === 0x90 && velocity > 0) {
        onNoteOn(note, velocity);
      } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
        onNoteOff(note);
      }
    };

    const syncInputs = () => {
      if (!midiAccess || cancelled) return;
      const names: string[] = [];
      midiAccess.inputs.forEach((input) => {
        names.push(input.name || "MIDI Keyboard");
        input.onmidimessage = handleMessage;
      });
      setStatus({
        supported: true,
        connectedDevices: names,
      });
    };

    navigator
      .requestMIDIAccess()
      .then((access) => {
        if (cancelled) return;
        midiAccess = access;
        syncInputs();
        access.onstatechange = syncInputs;
      })
      .catch(() => {
        if (cancelled) return;
        setStatus({
          supported: false,
          connectedDevices: [],
          error:
            "Không thể truy cập thiết bị MIDI. Vui lòng kiểm tra quyền truy cập và dùng HTTPS.",
        });
      });

    return () => {
      cancelled = true;
      if (midiAccess) {
        midiAccess.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
        midiAccess.onstatechange = null;
      }
    };
  }, [onNoteOn, onNoteOff]);

  return status;
}
