import crypto from "crypto";
import type { AIJobKind, AIJobStatus } from "@/types/music";

export const WEBHOOK_SIGNATURE_HEADER = "x-pianoai-signature";

export interface AIWebhookPayload {
  jobId: string;
  kind: AIJobKind;
  status: Extract<AIJobStatus, "processing" | "completed" | "failed">;
  progressMessage: string;
  resultMusicXml?: string;
  error?: string;
}

/**
 * Compute HMAC-SHA256 hex signature for webhook payloads shared between
 * the Python Serverless GPU worker and Next.js `/api/ai/webhook`.
 */
export function signWebhookPayload(rawBody: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

/**
 * Constant-time HMAC-SHA256 signature verification.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret: string | undefined
): boolean {
  if (!secret || !signatureHeader) return false;
  const expected = signWebhookPayload(rawBody, secret);
  const actual = signatureHeader.trim().toLowerCase();

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(actual, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Determine whether a failed AI job should refund the user's monthly quota.
 */
export function shouldRefundQuotaOnFailure(status: AIJobStatus): boolean {
  return status === "failed";
}
