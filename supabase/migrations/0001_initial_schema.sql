-- ==============================================================================
-- PianoAI Studio — Initial PostgreSQL Schema (Phase 3 & Phase 4 ready)
-- Designed for Supabase / PostgreSQL with Row Level Security (RLS).
-- All user-uploaded files and scores are private by default per PROJECT_SPEC.md.
-- ==============================================================================

create extension if not exists "pgcrypto";

-- 1. User profiles & plan tier
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  max_hand_span_semitones smallint not null default 12 check (max_hand_span_semitones between 7 and 16),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Saved PianoScore documents
create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  composer text,
  schema_version smallint not null default 1,
  note_count integer not null default 0,
  score_json jsonb not null,
  source_sha256 text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Per-user deduplication index (privacy-safe: never shared across users)
create index if not exists idx_scores_user_sha256
  on public.scores (user_id, source_sha256)
  where source_sha256 is not null;

create index if not exists idx_scores_user_updated
  on public.scores (user_id, updated_at desc);

-- 3. Uploaded source files stored in Cloudflare R2 / S3
create table if not exists public.score_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  score_id uuid references public.scores(id) on delete set null,
  object_key text not null unique,
  original_filename text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sha256 text not null,
  created_at timestamptz not null default now()
);

-- 4. Async AI jobs (Phase 4: Modal / RunPod Async API + Webhook callback)
create table if not exists public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_id uuid references public.score_files(id) on delete set null,
  result_score_id uuid references public.scores(id) on delete set null,
  kind text not null check (kind in ('omr', 'amt')),
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  provider_job_id text,
  progress_message text,
  error_message text,
  quota_refunded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_jobs_user_created
  on public.ai_jobs (user_id, created_at desc);

-- 5. Monthly AI usage quotas (Free vs Pro guardrails)
create table if not exists public.usage_quotas (
  user_id uuid not null references auth.users(id) on delete cascade,
  period_month text not null, -- e.g. '2026-12'
  omr_used integer not null default 0,
  amt_used integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, period_month)
);

-- ==============================================================================
-- Row Level Security (strictly private per user)
-- ==============================================================================
alter table public.profiles enable row level security;
alter table public.scores enable row level security;
alter table public.score_files enable row level security;
alter table public.ai_jobs enable row level security;
alter table public.usage_quotas enable row level security;

create policy "Users manage own profile"
  on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users manage own scores"
  on public.scores for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own files"
  on public.score_files for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users view own AI jobs"
  on public.ai_jobs for select
  using (auth.uid() = user_id);

create policy "Users create own AI jobs"
  on public.ai_jobs for insert
  with check (auth.uid() = user_id);

create policy "Users view own usage quotas"
  on public.usage_quotas for select
  using (auth.uid() = user_id);
