-- Incremental migration for AI Content Detection module
-- Safe to run on existing databases: does NOT drop or modify existing data.

-- 1. Create detection_reports table
create table if not exists public.detection_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  input_text text not null,
  analysis_result jsonb not null,
  detector_provider text not null,
  detector_mode text not null default 'heuristic'
    check (detector_mode in ('external', 'heuristic', 'mock')),
  word_count integer not null default 0 check (word_count >= 0),
  source_type text not null default 'text'
    check (source_type in ('text', 'txt', 'docx')),
  file_name text,
  created_at timestamptz not null default now()
);

create index if not exists detection_reports_user_created_idx
  on public.detection_reports (user_id, created_at desc);

-- 2. Enable Row Level Security on detection_reports
alter table public.detection_reports enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'detection_reports'
      and policyname = 'Users can view own detection reports'
  ) then
    create policy "Users can view own detection reports"
      on public.detection_reports for select
      using (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'detection_reports'
      and policyname = 'Users can insert own detection reports'
  ) then
    create policy "Users can insert own detection reports"
      on public.detection_reports for insert
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'detection_reports'
      and policyname = 'Users can delete own detection reports'
  ) then
    create policy "Users can delete own detection reports"
      on public.detection_reports for delete
      using (auth.uid() = user_id);
  end if;
end $$;

-- Explicit role grants (keep anon blocked, allow authenticated under RLS)
revoke all on public.detection_reports from anon;
grant select, insert, delete on public.detection_reports to authenticated;

-- 3. Safely add detection_count column to existing usage table without losing rows
alter table public.usage
  add column if not exists detection_count integer not null default 0;

-- 4. Atomic daily detection usage increment RPC (runs with caller's RLS permissions)
create or replace function public.increment_daily_detection_usage(
  p_words integer default 0
)
returns table (
  detection_count integer,
  words_processed integer
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'utc')::date;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.usage (user_id, usage_date, rewrite_count, detection_count, words_processed)
  values (v_uid, v_today, 0, 1, greatest(0, coalesce(p_words, 0)))
  on conflict (user_id, usage_date)
  do update set
    detection_count = public.usage.detection_count + 1,
    words_processed = public.usage.words_processed + greatest(0, coalesce(p_words, 0)),
    updated_at = now();

  return query
  select u.detection_count, u.words_processed
  from public.usage u
  where u.user_id = v_uid and u.usage_date = v_today;
end;
$$;

grant execute on function public.increment_daily_detection_usage(integer) to authenticated;
