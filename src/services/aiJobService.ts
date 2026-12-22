import type { AIJobKind, AIJobResult } from "@/types/music";

/**
 * Service Adapter for AI jobs (OMR & Audio-to-Score).
 * Talks strictly to `/api/ai/jobs` so UI never calls external GPU providers directly.
 */
export const aiJobService = {
  async submitJob(kind: AIJobKind, file: File): Promise<AIJobResult> {
    try {
      const res = await fetch("/api/ai/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          filename: file.name,
          sizeBytes: file.size,
        }),
      });
      const data = (await res.json()) as Partial<AIJobResult>;
      return {
        jobId: data.jobId ?? `job_${kind}_${Date.now()}`,
        kind,
        status: data.status ?? (res.ok ? "pending" : "failed"),
        progressMessage:
          data.progressMessage ??
          (res.ok
            ? "Đã gửi yêu cầu xử lý AI."
            : "Máy chủ AI hiện chưa được kích hoạt."),
        error: data.error,
      };
    } catch {
      return {
        jobId: `mock_${kind}_${Date.now()}`,
        kind,
        status: "failed",
        progressMessage: "Không thể kết nối tới API /api/ai/jobs.",
        error: "Vui lòng kiểm tra kết nối mạng và thử lại.",
      };
    }
  },
};
