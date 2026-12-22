import { describe, expect, it } from "vitest";
import {
  shouldRefundQuotaOnFailure,
  signWebhookPayload,
  verifyWebhookSignature,
} from "@/lib/aiWebhook";

describe("aiWebhook security helpers", () => {
  const secret = "test-webhook-secret-key";
  const body = JSON.stringify({
    jobId: "job_omr_12345678",
    kind: "omr",
    status: "completed",
    progressMessage: "Hoàn tất",
  });

  it("verifies a valid HMAC-SHA256 signature", () => {
    const sig = signWebhookPayload(body, secret);
    expect(verifyWebhookSignature(body, sig, secret)).toBe(true);
  });

  it("rejects tampered payloads, wrong secrets, and missing headers", () => {
    const sig = signWebhookPayload(body, secret);
    expect(verifyWebhookSignature(body + " ", sig, secret)).toBe(false);
    expect(verifyWebhookSignature(body, sig, "other-secret")).toBe(false);
    expect(verifyWebhookSignature(body, null, secret)).toBe(false);
    expect(verifyWebhookSignature(body, sig, undefined)).toBe(false);
  });

  it("refunds quota when a job fails", () => {
    expect(shouldRefundQuotaOnFailure("failed")).toBe(true);
    expect(shouldRefundQuotaOnFailure("completed")).toBe(false);
    expect(shouldRefundQuotaOnFailure("processing")).toBe(false);
  });
});
