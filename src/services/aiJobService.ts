import type { AIJobKind, AIJobResult } from "@/types/music";

/**
 * Service Adapter for AI jobs (OMR & Audio-to-Score).
 * Phase 1: Placeholder/mock boundary so UI never calls external GPU providers directly.
 * Phase 2: Plug in Basic Pitch (TF.js) beta/desktop-only for short audio.
 * Phase 4: Switch to Modal/RunPod Async API + Webhook callback.
 */
export const aiJobService = {
  async submitJob(kind: AIJobKind, _file: File): Promise<AIJobResult> {
    return {
      jobId: `mock_${kind}_${Date.now()}`,
      kind,
      status: "failed",
      progressMessage:
        kind === "omr"
          ? "Chức năng OMR sẽ được kích hoạt ở Giai đoạn 4 (GPU Server)."
          : "Chức năng Audio-to-Score (Basic Pitch beta) sẽ được mở ở Giai đoạn 2.",
      error:
        kind === "omr"
          ? "Giai đoạn 1 hỗ trợ nhập trực tiếp MIDI (.mid/.midi) và MusicXML (.xml/.musicxml/.mxl)."
          : "Giai đoạn 1 hỗ trợ nhập trực tiếp MIDI và MusicXML.",
    };
  },
};
