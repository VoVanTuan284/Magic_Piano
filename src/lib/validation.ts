/**
 * Upload validation rules shared between client UI and API routes,
 * matching PROJECT_SPEC.md Section 6.2.
 */

export type UploadCategory = "score" | "omr" | "audio";

export interface UploadRule {
  extensions: string[];
  maxBytes: number;
  label: string;
}

export const UPLOAD_RULES: Record<UploadCategory, UploadRule> = {
  score: {
    extensions: ["mid", "midi", "xml", "musicxml", "mxl"],
    maxBytes: 5 * 1024 * 1024,
    label: "MIDI / MusicXML (≤ 5 MB)",
  },
  omr: {
    extensions: ["png", "jpg", "jpeg", "pdf"],
    maxBytes: 10 * 1024 * 1024,
    label: "Ảnh / PDF (≤ 10 MB)",
  },
  audio: {
    extensions: ["mp3", "wav", "m4a"],
    maxBytes: 15 * 1024 * 1024,
    label: "Audio (≤ 15 MB)",
  },
};

export function validateUploadMetadata(
  category: UploadCategory,
  filename: string,
  sizeBytes: number
): { ok: true; extension: string } | { ok: false; error: string } {
  const rule = UPLOAD_RULES[category];
  if (!rule) {
    return { ok: false, error: "Loại file upload không hợp lệ." };
  }

  const cleanName = filename.trim();
  const ext = cleanName.includes(".")
    ? cleanName.split(".").pop()!.toLowerCase()
    : "";

  if (!ext || !rule.extensions.includes(ext)) {
    return {
      ok: false,
      error: `Định dạng .${ext || "unknown"} chưa được hỗ trợ cho nhóm ${rule.label}.`,
    };
  }

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: "Kích thước file không hợp lệ." };
  }

  if (sizeBytes > rule.maxBytes) {
    const mb = Math.round(rule.maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `File vượt quá giới hạn tối đa ${mb} MB cho nhóm ${rule.label}.`,
    };
  }

  return { ok: true, extension: ext };
}

/**
 * Build a safe, non-colliding object storage key scoped strictly to a user_id.
 */
export function buildUserObjectKey(
  userId: string,
  category: UploadCategory,
  filename: string
): string {
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeName = filename
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "_")
    .slice(-80);
  const stamp = Date.now();
  return `users/${safeUser}/${category}/${stamp}_${safeName}`;
}
