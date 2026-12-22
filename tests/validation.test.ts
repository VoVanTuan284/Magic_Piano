import { describe, expect, it } from "vitest";
import { buildUserObjectKey, validateUploadMetadata } from "@/lib/validation";

describe("upload validation", () => {
  it("accepts valid MIDI and MusicXML files within 5 MB", () => {
    expect(validateUploadMetadata("score", "song.mid", 120_000).ok).toBe(true);
    expect(validateUploadMetadata("score", "sheet.mxl", 4 * 1024 * 1024).ok).toBe(true);
  });

  it("rejects oversized or unsupported files", () => {
    const tooLarge = validateUploadMetadata("score", "huge.mid", 6 * 1024 * 1024);
    expect(tooLarge.ok).toBe(false);

    const badExt = validateUploadMetadata("omr", "script.exe", 1024);
    expect(badExt.ok).toBe(false);

    expect(validateUploadMetadata("omr", "scan.pdf", 9 * 1024 * 1024).ok).toBe(true);
    expect(validateUploadMetadata("audio", "clip.mp3", 16 * 1024 * 1024).ok).toBe(false);
  });

  it("builds sanitized user-scoped R2 object keys", () => {
    const key = buildUserObjectKey("user-123", "omr", "My Sheet (Final).PDF");
    expect(key.startsWith("users/user-123/omr/")).toBe(true);
    expect(key.endsWith("_my_sheet__final_.pdf")).toBe(true);
  });
});
