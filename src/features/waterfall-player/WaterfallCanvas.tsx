"use client";

import React, { useCallback, useEffect, useRef } from "react";
import { isBlackKey, midiToNoteName } from "@/lib/musicMath";
import { playbackClock, useStudioStore } from "@/stores/useStudioStore";
import { audioEngine } from "./audioEngine";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const WHITE_KEY_COLOR = "#f4f4f5";
const BLACK_KEY_COLOR = "#18181b";
const RH_COLOR = "#3b82f6"; // Blue for right hand
const RH_GLOW = "#60a5fa";
const LH_COLOR = "#22c55e"; // Green for left hand
const LH_GLOW = "#4ade80";

const MIN_VIEW_MIDI = 36; // C2
const MAX_VIEW_MIDI = 84; // C6

interface WaterfallCanvasProps {
  onVirtualNoteOn: (midi: number, velocity: number) => void;
  onVirtualNoteOff: (midi: number) => void;
  timeDisplayRef?: React.RefObject<HTMLSpanElement | null>;
  progressRef?: React.RefObject<HTMLInputElement | null>;
}

function buildKeyLayout(width: number, minMidi: number, maxMidi: number) {
  const whiteKeys: number[] = [];
  for (let m = minMidi; m <= maxMidi; m++) {
    if (!isBlackKey(m)) whiteKeys.push(m);
  }
  const whiteW = width / whiteKeys.length;
  const blackW = whiteW * 0.62;

  const keyRects = new Map<
    number,
    { x: number; w: number; isBlack: boolean }
  >();

  let whiteIdx = 0;
  for (let m = minMidi; m <= maxMidi; m++) {
    if (!isBlackKey(m)) {
      keyRects.set(m, { x: whiteIdx * whiteW, w: whiteW, isBlack: false });
      whiteIdx++;
    }
  }

  // Place black keys between adjacent white keys
  for (let m = minMidi; m <= maxMidi; m++) {
    if (isBlackKey(m)) {
      const prevWhite = keyRects.get(m - 1);
      if (prevWhite) {
        keyRects.set(m, {
          x: prevWhite.x + whiteW - blackW / 2,
          w: blackW,
          isBlack: true,
        });
      }
    }
  }

  return { keyRects, whiteW, blackW };
}

function formatClock(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
}

/**
 * 60fps HTML5 Canvas 2D Waterfall / Synthesia player.
 * Reads directly from `playbackClock` & Zustand `getState()` inside requestAnimationFrame
 * so React never re-renders per frame.
 */
export const WaterfallCanvas: React.FC<WaterfallCanvasProps> = ({
  onVirtualNoteOn,
  onVirtualNoteOff,
  timeDisplayRef,
  progressRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const activePointerMidiRef = useRef<number | null>(null);
  const layoutRef = useRef<{
    minMidi: number;
    maxMidi: number;
    keyboardY: number;
    keyRects: Map<number, { x: number; w: number; isBlack: boolean }>;
  }>({
    minMidi: MIN_VIEW_MIDI,
    maxMidi: MAX_VIEW_MIDI,
    keyboardY: 320,
    keyRects: new Map(),
  });

  const getMidiRange = useCallback(() => {
    const score = useStudioStore.getState().score;
    if (score.notes.length === 0) return { minMidi: MIN_VIEW_MIDI, maxMidi: MAX_VIEW_MIDI };
    let min = Infinity;
    let max = -Infinity;
    for (const n of score.notes) {
      if (n.pitch < min) min = n.pitch;
      if (n.pitch > max) max = n.pitch;
    }
    const paddedMin = Math.max(21, Math.min(MIN_VIEW_MIDI, Math.floor((min - 4) / 12) * 12));
    const paddedMax = Math.min(108, Math.max(MAX_VIEW_MIDI, Math.ceil((max + 4) / 12) * 12));
    return { minMidi: paddedMin, maxMidi: paddedMax };
  }, []);

  const spawnParticles = useCallback((x: number, y: number, color: string) => {
    for (let i = 0; i < 6; i++) {
      const angle = -Math.PI + Math.random() * Math.PI;
      const speed = 35 + Math.random() * 90;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.25,
        color,
        size: 2 + Math.random() * 2.5,
      });
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let countInAcc = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const frame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const state = useStudioStore.getState();
      const { score, isPlaying, settings, duration, countInRemaining } = state;
      const { minMidi, maxMidi } = getMidiRange();

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const keyboardH = Math.min(130, Math.max(92, Math.floor(height * 0.27)));
      const keyboardY = height - keyboardH;
      const fallWindowSec = 3.0;
      const pxPerSec = keyboardY / fallWindowSec;

      const { keyRects, whiteW } = buildKeyLayout(width, minMidi, maxMidi);
      layoutRef.current = { minMidi, maxMidi, keyboardY, keyRects };

      // Advance count-in if active
      if (isPlaying && countInRemaining > 0) {
        const bpm = score.tempoMap[0]?.bpm ?? 120;
        const beatDur = 60 / (bpm * settings.playbackRate);
        countInAcc += dt;
        if (countInAcc >= beatDur) {
          countInAcc -= beatDur;
          const nextRemaining = countInRemaining - 1;
          audioEngine.playMetronomeClick(nextRemaining === 0);
          state.setCountInRemaining(nextRemaining);
        }
      } else {
        countInAcc = 0;
      }

      // Advance playback clock
      const prevTime = playbackClock.currentTime;
      if (isPlaying && countInRemaining === 0) {
        const nextTime = prevTime + dt * settings.playbackRate;

        // Wait Mode check: pause at upcoming notes matching enabled hands until pressed
        if (settings.waitMode) {
          const upcomingToWait = score.notes.filter((n) => {
            if (n.hand === "left" && !settings.playLeftHand) return false;
            if (n.hand === "right" && !settings.playRightHand) return false;
            return (
              !playbackClock.triggeredNoteIds.has(n.id) &&
              n.startTime >= prevTime - 0.02 &&
              n.startTime <= nextTime + 0.02
            );
          });

          if (upcomingToWait.length > 0) {
            playbackClock.waitingForMidi = true;
            playbackClock.pendingWaitNotes.clear();
            upcomingToWait.forEach((n) => playbackClock.pendingWaitNotes.add(n.pitch));
            playbackClock.currentTime = Math.min(
              nextTime,
              upcomingToWait[0].startTime
            );
          }

          if (playbackClock.waitingForMidi) {
            let allPressed = true;
            playbackClock.pendingWaitNotes.forEach((p) => {
              if (!playbackClock.pressedNotes.has(p)) allPressed = false;
            });
            if (allPressed && playbackClock.pendingWaitNotes.size > 0) {
              // Satisfied! Mark triggered and continue
              upcomingToWait.forEach((n) => {
                playbackClock.triggeredNoteIds.add(n.id);
                const rect = keyRects.get(n.pitch);
                if (rect) {
                  spawnParticles(
                    rect.x + rect.w / 2,
                    keyboardY,
                    n.hand === "right" ? RH_GLOW : LH_GLOW
                  );
                }
              });
              playbackClock.waitingForMidi = false;
              playbackClock.pendingWaitNotes.clear();
              playbackClock.currentTime = nextTime;
            }
          } else {
            playbackClock.currentTime = nextTime;
          }
        } else {
          playbackClock.waitingForMidi = false;
          playbackClock.pendingWaitNotes.clear();
          playbackClock.currentTime = nextTime;
        }

        // Handle A-B loop
        if (
          settings.loopEnabled &&
          settings.loopEndTime > settings.loopStartTime &&
          playbackClock.currentTime >= settings.loopEndTime
        ) {
          playbackClock.currentTime = settings.loopStartTime;
          playbackClock.triggeredNoteIds.clear();
          playbackClock.lastMetronomeBeat = -1;
        } else if (playbackClock.currentTime > duration + 0.5) {
          playbackClock.currentTime = duration;
          state.setIsPlaying(false);
        }

        // Metronome click on beat boundaries
        if (settings.metronomeEnabled && !playbackClock.waitingForMidi) {
          const bpm = score.tempoMap[0]?.bpm ?? 120;
          const beatNum = Math.floor((playbackClock.currentTime * bpm) / 60);
          if (beatNum !== playbackClock.lastMetronomeBeat && beatNum >= 0) {
            playbackClock.lastMetronomeBeat = beatNum;
            const beatsPerBar = score.timeSignatures[0]?.numerator ?? 4;
            audioEngine.playMetronomeClick(beatNum % beatsPerBar === 0);
          }
        }

        // Trigger audio for newly crossed notes (when NOT in wait mode)
        if (!settings.waitMode) {
          for (const n of score.notes) {
            if (playbackClock.triggeredNoteIds.has(n.id)) continue;
            if (n.startTime <= playbackClock.currentTime && n.startTime >= prevTime - 0.15) {
              playbackClock.triggeredNoteIds.add(n.id);
              const enabled =
                (n.hand === "left" && settings.playLeftHand) ||
                (n.hand === "right" && settings.playRightHand);
              if (enabled) {
                audioEngine.playNote(
                  n.pitch,
                  n.duration / settings.playbackRate,
                  n.velocity
                );
                const rect = keyRects.get(n.pitch);
                if (rect) {
                  spawnParticles(
                    rect.x + rect.w / 2,
                    keyboardY,
                    n.hand === "right" ? RH_GLOW : LH_GLOW
                  );
                }
              }
            }
          }
        }
      }

      const nowTime = playbackClock.currentTime;

      // Update lightweight DOM refs directly (no React re-render)
      if (timeDisplayRef?.current) {
        timeDisplayRef.current.textContent = `${formatClock(nowTime)} / ${formatClock(duration)}`;
      }
      if (progressRef?.current && duration > 0) {
        progressRef.current.value = String(
          Math.min(1000, Math.max(0, Math.round((nowTime / duration) * 1000)))
        );
      }

      // --- DRAW BACKGROUND ---
      ctx.fillStyle = "#09090b";
      ctx.fillRect(0, 0, width, height);

      // Subtle vertical octave guide lines
      for (let m = minMidi; m <= maxMidi; m++) {
        if (m % 12 === 0) {
          const rect = keyRects.get(m);
          if (rect) {
            ctx.strokeStyle = "rgba(255,255,255,0.06)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(rect.x, 0);
            ctx.lineTo(rect.x, keyboardY);
            ctx.stroke();
          }
        }
      }

      // Subtle horizontal beat grid lines
      const bpm = score.tempoMap[0]?.bpm ?? 120;
      const beatSec = 60 / bpm;
      const firstBeat = Math.max(0, Math.floor(nowTime / beatSec));
      const lastBeat = Math.ceil((nowTime + fallWindowSec) / beatSec);
      const beatsPerBar = score.timeSignatures[0]?.numerator ?? 4;
      for (let b = firstBeat; b <= lastBeat; b++) {
        const t = b * beatSec;
        const y = keyboardY - (t - nowTime) * pxPerSec;
        if (y < 0 || y > keyboardY) continue;
        ctx.strokeStyle =
          b % beatsPerBar === 0
            ? "rgba(255,255,255,0.12)"
            : "rgba(255,255,255,0.035)";
        ctx.lineWidth = b % beatsPerBar === 0 ? 1.2 : 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // A-B Loop region tint
      if (settings.loopEnabled && settings.loopEndTime > settings.loopStartTime) {
        const yStart = keyboardY - (settings.loopStartTime - nowTime) * pxPerSec;
        const yEnd = keyboardY - (settings.loopEndTime - nowTime) * pxPerSec;
        const top = Math.max(0, Math.min(yStart, yEnd));
        const bottom = Math.min(keyboardY, Math.max(yStart, yEnd));
        if (bottom > top) {
          ctx.fillStyle = "rgba(234, 179, 8, 0.06)";
          ctx.fillRect(0, top, width, bottom - top);
        }
      }

      // Active sounding notes map for keyboard highlight
      const activeKeyColors = new Map<number, string>();

      // --- DRAW FALLING NOTES ---
      for (const n of score.notes) {
        const end = n.startTime + n.duration;
        if (end < nowTime - 0.1 || n.startTime > nowTime + fallWindowSec + 0.1) {
          continue;
        }
        const rect = keyRects.get(n.pitch);
        if (!rect) continue;

        const isEnabledHand =
          (n.hand === "left" && settings.playLeftHand) ||
          (n.hand === "right" && settings.playRightHand);
        const isActive = n.startTime <= nowTime && end >= nowTime;
        const baseColor = n.hand === "right" ? RH_COLOR : LH_COLOR;
        const glowColor = n.hand === "right" ? RH_GLOW : LH_GLOW;

        if (isActive && isEnabledHand) {
          activeKeyColors.set(n.pitch, glowColor);
        }

        const yBottom = keyboardY - (n.startTime - nowTime) * pxPerSec;
        const yTop = keyboardY - (end - nowTime) * pxPerSec;
        const noteH = Math.max(6, yBottom - yTop);
        const clampedTop = Math.max(0, yTop);
        const clampedH = Math.min(keyboardY, yBottom) - clampedTop;
        if (clampedH <= 0) continue;

        const pad = rect.isBlack ? 1 : 2;
        const x = rect.x + pad;
        const w = Math.max(4, rect.w - pad * 2);

        ctx.save();
        ctx.globalAlpha = isEnabledHand ? 1 : 0.28;
        ctx.fillStyle = isActive ? glowColor : baseColor;
        const radius = Math.min(5, w / 2, clampedH / 2);
        ctx.beginPath();
        ctx.roundRect(x, clampedTop, w, clampedH, radius);
        ctx.fill();

        // Crisp inner highlight on active note
        if (isActive) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Optional finger badge when note bar is tall enough
        if (n.finger && noteH >= 20 && clampedBottomVisible(yBottom, keyboardY)) {
          ctx.fillStyle = "#09090b";
          ctx.font = `bold ${Math.max(10, Math.min(12, w * 0.55))}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText(
            String(n.finger),
            x + w / 2,
            Math.min(yBottom - 3, keyboardY - 3)
          );
        }
        ctx.restore();
      }

      // --- DRAW HIT LINE ---
      ctx.fillStyle = playbackClock.waitingForMidi ? "#facc15" : "#3f3f46";
      ctx.fillRect(0, keyboardY - 2, width, 3);

      // --- DRAW PARTICLES ---
      const nextParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        const alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        nextParticles.push(p);
      }
      particlesRef.current = nextParticles;

      // --- DRAW PIANO KEYBOARD ---
      // 1. White keys
      for (let m = minMidi; m <= maxMidi; m++) {
        if (isBlackKey(m)) continue;
        const rect = keyRects.get(m);
        if (!rect) continue;

        const isPressed = playbackClock.pressedNotes.has(m);
        const isWaiting = playbackClock.pendingWaitNotes.has(m);
        const activeColor = activeKeyColors.get(m);

        ctx.fillStyle = isPressed
          ? "#fde047"
          : isWaiting
            ? "#fef08a"
            : activeColor || WHITE_KEY_COLOR;
        ctx.fillRect(rect.x, keyboardY, rect.w - 1, keyboardH);

        // Key border bottom shadow
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.fillRect(rect.x, height - 4, rect.w - 1, 4);

        // Label C notes
        if (m % 12 === 0 && whiteW >= 18) {
          ctx.fillStyle = "#52525b";
          ctx.font = "10px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText(midiToNoteName(m), rect.x + rect.w / 2, height - 8);
        }
      }

      // 2. Black keys
      const blackH = Math.floor(keyboardH * 0.62);
      for (let m = minMidi; m <= maxMidi; m++) {
        if (!isBlackKey(m)) continue;
        const rect = keyRects.get(m);
        if (!rect) continue;

        const isPressed = playbackClock.pressedNotes.has(m);
        const isWaiting = playbackClock.pendingWaitNotes.has(m);
        const activeColor = activeKeyColors.get(m);

        ctx.fillStyle = isPressed
          ? "#facc15"
          : isWaiting
            ? "#eab308"
            : activeColor || BLACK_KEY_COLOR;
        ctx.beginPath();
        ctx.roundRect(rect.x, keyboardY, rect.w, blackH, [0, 0, 3, 3]);
        ctx.fill();
        ctx.strokeStyle = "#27272a";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Count-in overlay
      if (isPlaying && countInRemaining > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(9, 9, 11, 0.5)";
        ctx.fillRect(0, 0, width, keyboardY);
        ctx.fillStyle = "#facc15";
        ctx.font = "bold 72px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(countInRemaining), width / 2, keyboardY / 2);
        ctx.restore();
      }

      // Wait mode banner
      if (isPlaying && playbackClock.waitingForMidi) {
        ctx.save();
        ctx.fillStyle = "rgba(250, 204, 21, 0.14)";
        ctx.fillRect(width / 2 - 140, 14, 280, 30);
        ctx.strokeStyle = "rgba(250, 204, 21, 0.6)";
        ctx.strokeRect(width / 2 - 140, 14, 280, 30);
        ctx.fillStyle = "#fde047";
        ctx.font = "600 12px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Đang chờ bạn bấm đúng phím vàng...", width / 2, 29);
        ctx.restore();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [getMidiRange, spawnParticles, timeDisplayRef, progressRef]);

  const hitTestMidi = (clientX: number, clientY: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const { minMidi, maxMidi, keyboardY, keyRects } = layoutRef.current;
    if (y < keyboardY) return null;

    const keyboardH = rect.height - keyboardY;
    const blackH = Math.floor(keyboardH * 0.62);

    // Check black keys first (on top)
    if (y <= keyboardY + blackH) {
      for (let m = minMidi; m <= maxMidi; m++) {
        if (!isBlackKey(m)) continue;
        const k = keyRects.get(m);
        if (k && x >= k.x && x <= k.x + k.w) return m;
      }
    }
    // Check white keys
    for (let m = minMidi; m <= maxMidi; m++) {
      if (isBlackKey(m)) continue;
      const k = keyRects.get(m);
      if (k && x >= k.x && x <= k.x + k.w) return m;
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const midi = hitTestMidi(e.clientX, e.clientY);
    if (midi !== null) {
      e.currentTarget.setPointerCapture(e.pointerId);
      activePointerMidiRef.current = midi;
      onVirtualNoteOn(midi, 96);
    }
  };

  const handlePointerUp = () => {
    if (activePointerMidiRef.current !== null) {
      onVirtualNoteOff(activePointerMidiRef.current);
      activePointerMidiRef.current = null;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="h-full w-full touch-none select-none"
      aria-label="Bàn phím piano và nốt rơi Waterfall"
    />
  );
};

function clampedBottomVisible(yBottom: number, keyboardY: number): boolean {
  return yBottom > 24 && yBottom <= keyboardY + 10;
}
