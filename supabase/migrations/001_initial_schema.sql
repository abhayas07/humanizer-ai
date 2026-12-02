-- Humanly AI initial PostgreSQL schema for Supabase
-- Run this migration in your Supabase SQL Editor or via `supabase db push`.

create extension if not exists pgcrypto;

-- 1. Profiles table (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  plan text not null default 'free',
  default_mode text not null default 'professional'
    check (default_mode in ('casual', 'professional', 'academic', 'simple', 'creative')),
  default_strength text not null default 'balanced'
    check (default_strength in ('light', 'balanced', 'strong')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Rewrites history table
create table if not exists public.rewrites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  original_text text not null,
  rewritten_text text not null,
  variations jsonb not null default '[]'::jsonb,
  mode text not null
    check (mode in ('casual', 'professional', 'academic', 'simple', 'creative')),
  strength text not null
    check (strength in ('light', 'balanced', 'strong')),
  input_words integer not null default 0,
  output_words integer not null default 0,
  input_chars integer not null default 0,
  output_chars integer not null default 0,
  provider text not null default 'gemini',
  model text not null default 'gemini-4-hydrogen',
  is_mock boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists rewrites_user_created_idx
  on public.rewrites (user_id, created_at desc);

-- 3. Daily usage tracking table
create table if not exists public.usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default (now() at time zone 'utc')::date,
  rewrite_count integer not null default 0 check (rewrite_count >= 0),
  words_processed integer not null default 0 check (words_processed >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, usage_date)
);

create index if not exists usage_user_date_idx
  on public.usage (user_id, usage_date desc);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.rewrites enable row level security;
alter table public.usage enable row level security;

-- Profiles RLS Policies
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Rewrites RLS Policies
create policy "Users can view own rewrites"
  on public.rewrites for select
  using (auth.uid() = user_id);

create policy "Users can insert own rewrites"
  on public.rewrites for insert
  with check (auth.uid() = user_id);

create policy "Users can update own rewrites"
  on public.rewrites for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own rewrites"
  on public.rewrites for delete
  using (auth.uid() = user_id);

-- Usage RLS Policies
create policy "Users can view own usage"
  on public.usage for select
  using (auth.uid() = user_id);

create policy "Users can insert own usage"
  on public.usage for insert
  with check (auth.uid() = user_id);

create policy "Users can update own usage"
  on public.usage for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own usage"
  on public.usage for delete
  using (auth.uid() = user_id);

-- Automatic updated_at helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_usage_updated_at on public.usage;
create trigger set_usage_updated_at
  before update on public.usage
  for each row execute function public.set_updated_at();

-- Auto-create profile when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Atomic daily usage increment RPC (runs with caller's RLS permissions)
create or replace function public.increment_daily_usage(
  p_words integer default 0
)
returns table (
  rewrite_count integer,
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

  insert into public.usage (user_id, usage_date, rewrite_count, words_processed)
  values (v_uid, v_today, 1, greatest(0, coalesce(p_words, 0)))
  on conflict (user_id, usage_date)
  do update set
    rewrite_count = public.usage.rewrite_count + 1,
    words_processed = public.usage.words_processed + greatest(0, coalesce(p_words, 0)),
    updated_at = now();

  return query
  select u.rewrite_count, u.words_processed
  from public.usage u
  where u.user_id = v_uid and u.usage_date = v_today;
end;
$$;
