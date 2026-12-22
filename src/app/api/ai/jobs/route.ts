import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type { AIJobKind } from "@/types/music";
import { validateUploadMetadata } from "@/lib/validation";

interface CreateAIJobBody {
  kind?: AIJobKind;
  filename?: string;
  sizeBytes?: number;
  objectKey?: string;
}

/**
 * POST /api/ai/jobs
 * Orchestrates async AI jobs by dispatching to Modal / RunPod Serverless GPU
 * with a webhook callback URL per PROJECT_SPEC.md Section 6.1.
 */
export async function POST(req: NextRequest) {
  let body: CreateAIJobBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON không hợp lệ." },
      { status: 400 }
    );
  }

  const kind = body.kind;
  if (kind !== "omr" && kind !== "amt") {
    return NextResponse.json(
      { error: "Loại tác vụ AI không hợp lệ (chỉ hỗ trợ 'omr' hoặc 'amt')." },
      { status: 400 }
    );
  }

  const category = kind === "omr" ? "omr" : "audio";
  const check = validateUploadMetadata(
    category,
    String(body.filename ?? ""),
    Number(body.sizeBytes ?? 0)
  );
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const jobId = `job_${kind}_${crypto.randomUUID().slice(0, 8)}`;
  const provider = process.env.AI_PROVIDER || "mock";
  const endpointUrl =
    kind === "omr"
      ? process.env.MODAL_OMR_ENDPOINT_URL
      : process.env.MODAL_AMT_ENDPOINT_URL;

  if (provider === "mock" || !endpointUrl) {
    return NextResponse.json(
      {
        jobId,
        kind,
        status: "failed",
        progressMessage:
          kind === "omr"
            ? "AI Worker (OMR) chưa được kích hoạt — đang chạy chế độ mock cục bộ."
            : "AI Worker (Audio-to-Score) chưa được kích hoạt — đang chạy chế độ mock cục bộ.",
        error:
          "Vui lòng cấu hình AI_PROVIDER=modal và MODAL_OMR_ENDPOINT_URL / MODAL_AMT_ENDPOINT_URL để chạy GPU Server thật.",
      },
      { status: 501 }
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";
  const webhookUrl = appUrl ? `${appUrl.replace(/\/$/, "")}/api/ai/webhook` : undefined;

  try {
    const dispatchRes = await fetch(endpointUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        job_id: jobId,
        kind,
        object_key: body.objectKey,
        filename: body.filename,
        webhook_url: webhookUrl,
      }),
    });

    if (!dispatchRes.ok) {
      return NextResponse.json(
        {
          jobId,
          kind,
          status: "failed",
          progressMessage: "Không thể gửi tác vụ tới GPU Worker.",
          quotaRefunded: true,
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        jobId,
        kind,
        status: "pending",
        progressMessage:
          kind === "omr"
            ? "Đã đưa vào hàng đợi OMR (đang khởi động GPU)..."
            : "Đã đưa vào hàng đợi tách nhạc & nhận diện nốt...",
      },
      { status: 202 }
    );
  } catch {
    return NextResponse.json(
      {
        jobId,
        kind,
        status: "failed",
        progressMessage: "Lỗi kết nối tới máy chủ AI GPU.",
        quotaRefunded: true,
      },
      { status: 502 }
    );
  }
}
