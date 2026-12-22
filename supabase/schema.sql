-- CodeCity Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor when enabling cloud authentication & storage.

create extension if not exists "pgcrypto";

create table if not exists public.repositories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  slug text not null,
  owner text not null,
  name text not null,
  full_name text not null,
  url text not null,
  description text,
  default_branch text default 'main',
  is_private boolean default false,
  stars integer default 0,
  primary_language text,
  overall_health integer check (overall_health between 0 and 100),
  total_files integer default 0,
  total_directories integer default 0,
  total_loc integer default 0,
  high_risk_files integer default 0,
  analysis_summary jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (user_id, full_name)
);

create table if not exists public.analysis_snapshots (
  id uuid primary key default gen_random_uuid(),
  repository_id uuid not null references public.repositories(id) on delete cascade,
  commit_sha text,
  overall_health integer check (overall_health between 0 and 100),
  metrics jsonb not null,
  districts jsonb not null,
  created_at timestamptz default now()
);

comment on column public.repositories.analysis_summary is
  'Derived scan metrics and architecture metadata only; never raw repository source code.';
comment on column public.analysis_snapshots.metrics is
  'Derived scan metrics only; never raw repository source code.';

create index if not exists analysis_snapshots_repository_created_at_idx
  on public.analysis_snapshots (repository_id, created_at desc);

create table if not exists public.user_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro', 'team')),
  status text not null default 'active',
  stripe_customer_id text,
  stripe_subscription_id text,
  stripe_price_id text,
  current_period_end timestamptz,
  updated_at timestamptz default now()
);

alter table public.user_subscriptions
  add column if not exists stripe_subscription_id text,
  add column if not exists stripe_price_id text;

create unique index if not exists user_subscriptions_stripe_subscription_id_uidx
  on public.user_subscriptions (stripe_subscription_id)
  where stripe_subscription_id is not null;

create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) <= 254),
  plan text not null check (plan in ('pro', 'team')),
  created_at timestamptz not null default now(),
  unique (email, plan)
);

-- Enable Row Level Security (private repositories are isolated to their owner)
alter table public.repositories enable row level security;
alter table public.analysis_snapshots enable row level security;
alter table public.user_subscriptions enable row level security;
alter table public.waitlist enable row level security;

create policy "Anyone can join the waitlist"
  on public.waitlist for insert
  with check (true);

create policy "Users can view their own repositories"
  on public.repositories for select
  using (auth.uid() = user_id);

create policy "Users can insert their own repositories"
  on public.repositories for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own repositories"
  on public.repositories for update
  using (auth.uid() = user_id);

create policy "Users can delete their own repositories"
  on public.repositories for delete
  using (auth.uid() = user_id);

create policy "Users can view snapshots for their repositories"
  on public.analysis_snapshots for select
  using (
    exists (
      select 1 from public.repositories r
      where r.id = analysis_snapshots.repository_id and r.user_id = auth.uid()
    )
  );

create policy "Users can insert snapshots for their repositories"
  on public.analysis_snapshots for insert
  with check (
    exists (
      select 1 from public.repositories r
      where r.id = analysis_snapshots.repository_id and r.user_id = auth.uid()
    )
  );

create policy "Users can view their own subscription"
  on public.user_subscriptions for select
  using (auth.uid() = user_id);
