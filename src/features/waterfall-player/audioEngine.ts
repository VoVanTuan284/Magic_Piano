import { Soundfont } from "smplr";

/**
 * Low-latency piano audio engine powered by `smplr` SoundFont + Web Audio API.
 * Includes a crisp click metronome and safe browser autoplay handling.
 */
class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private piano: Soundfont | null = null;
  private loadingPromise: Promise<void> | null = null;
  private volume = 0.85;
  private ready = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  async init(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        // Autoplay policy may still block until direct user gesture
      }
    }

    if (this.ready) return;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        const piano = new Soundfont(ctx, {
          instrument: "acoustic_grand_piano",
          volume: Math.round(this.volume * 100),
        });
        await piano.load;
        this.piano = piano;
        this.ready = true;
      } catch {
        // Graceful fallback to lightweight Web Audio synth if SoundFont CDN fails
        this.piano = null;
        this.ready = false;
      } finally {
        this.loadingPromise = null;
      }
    })();

    return this.loadingPromise;
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.piano) {
      try {
        this.piano.output.setVolume(Math.round(this.volume * 100));
      } catch {
        // Ignore if not supported
      }
    }
  }

  playNote(midi: number, durationSeconds = 0.8, velocity = 84) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const scaledVel = Math.max(
      1,
      Math.min(127, Math.round(velocity * this.volume))
    );

    if (this.piano && this.ready) {
      try {
        this.piano.start({
          note: midi,
          velocity: scaledVel,
          duration: Math.max(0.08, durationSeconds),
        });
        return;
      } catch {
        // Fallback below
      }
    }

    // Lightweight triangle-wave piano fallback (offline / before SoundFont finishes loading)
    const now = ctx.currentTime;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);

    const peak = (scaledVel / 127) * 0.25;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + Math.max(0.15, durationSeconds)
    );

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + Math.max(0.2, durationSeconds + 0.05));
  }

  playMetronomeClick(accent = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(accent ? 1100 : 800, now);

    gain.gain.setValueAtTime(Math.max(0.01, this.volume * (accent ? 0.35 : 0.2)), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}

export const audioEngine = new PianoAudioEngine();
