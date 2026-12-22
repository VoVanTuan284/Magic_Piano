import { NextResponse } from "next/server";

/**
 * Safe runtime health & integration readiness check (never exposes secret values).
 */
export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "PianoAI Studio",
    mode:
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        ? "cloud"
        : "local-mvp",
    integrations: {
      database: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      objectStorageR2: Boolean(
        process.env.R2_ACCOUNT_ID &&
          process.env.R2_ACCESS_KEY_ID &&
          process.env.R2_SECRET_ACCESS_KEY
      ),
      aiWorker: process.env.AI_PROVIDER || "mock",
    },
    timestamp: new Date().toISOString(),
  });
}
