import { NextRequest, NextResponse } from "next/server";
import {
  buildUserObjectKey,
  validateUploadMetadata,
  type UploadCategory,
} from "@/lib/validation";

/**
 * Presigned Upload URL endpoint skeleton for Cloudflare R2 / AWS S3 (Phase 3).
 * Validates file type & size guardrails per PROJECT_SPEC.md Section 6.2.
 */
export async function POST(req: NextRequest) {
  let body: {
    category?: UploadCategory;
    filename?: string;
    sizeBytes?: number;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON không hợp lệ." },
      { status: 400 }
    );
  }

  const category = body.category ?? "score";
  const filename = String(body.filename ?? "");
  const sizeBytes = Number(body.sizeBytes ?? 0);

  const check = validateUploadMetadata(category, filename, sizeBytes);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const hasR2 = Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
  );

  if (!hasR2) {
    return NextResponse.json(
      {
        error:
          "Cloudflare R2 chưa được cấu hình. Ứng dụng đang chạy chế độ lưu trữ cục bộ (IndexedDB).",
        setupHint:
          "Cấu hình R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY và R2_BUCKET_NAME trong .env.local hoặc Vercel.",
      },
      { status: 501 }
    );
  }

  // Once R2 SDK (@aws-sdk/client-s3 + @aws-sdk/s3-request-presigner) and Auth session
  // are attached, replace this placeholder userId with the verified auth session user ID.
  const objectKey = buildUserObjectKey("authenticated-user", category, filename);

  return NextResponse.json(
    {
      objectKey,
      message: "Endpoint đã sẵn sàng gắn AWS S3 SDK presigner cho Cloudflare R2.",
    },
    { status: 501 }
  );
}
