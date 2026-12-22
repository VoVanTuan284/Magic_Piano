import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/ai/jobs/[id]
 * Polling endpoint for frontend to fetch real-time job progress once PostgreSQL is wired.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || !id.startsWith("job_")) {
    return NextResponse.json({ error: "Mã job không hợp lệ." }, { status: 400 });
  }

  return NextResponse.json(
    {
      jobId: id,
      status: "failed",
      progressMessage:
        "Chưa kết nối PostgreSQL (`ai_jobs`). Hãy cấu hình Supabase env ở Giai đoạn 3 để theo dõi job thật.",
    },
    { status: 501 }
  );
}
