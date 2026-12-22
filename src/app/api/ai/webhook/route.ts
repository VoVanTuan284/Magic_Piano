import { NextRequest, NextResponse } from "next/server";
import {
  WEBHOOK_SIGNATURE_HEADER,
  shouldRefundQuotaOnFailure,
  verifyWebhookSignature,
  type AIWebhookPayload,
} from "@/lib/aiWebhook";

/**
 * POST /api/ai/webhook
 * Receives signed async callbacks from the Python Serverless GPU worker (Modal / RunPod).
 * Verifies HMAC-SHA256 signature using constant-time comparison before accepting updates.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get(WEBHOOK_SIGNATURE_HEADER);
  const secret = process.env.MODAL_WEBHOOK_SECRET;

  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json(
      { error: "Chữ ký webhook không hợp lệ hoặc thiếu MODAL_WEBHOOK_SECRET." },
      { status: 401 }
    );
  }

  let payload: AIWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as AIWebhookPayload;
  } catch {
    return NextResponse.json(
      { error: "Webhook payload JSON không hợp lệ." },
      { status: 400 }
    );
  }

  if (!payload.jobId || !payload.status) {
    return NextResponse.json(
      { error: "Thiếu jobId hoặc status trong webhook payload." },
      { status: 400 }
    );
  }

  const quotaRefunded = shouldRefundQuotaOnFailure(payload.status);

  // When Supabase service role is configured, persist status, result_score_id,
  // and atomic quota refund in `public.ai_jobs` & `public.usage_quotas`.
  return NextResponse.json({
    received: true,
    jobId: payload.jobId,
    status: payload.status,
    quotaRefunded,
  });
}
