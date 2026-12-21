
-- ROBLOX CODE HUNTER DATABASE

create extension if not exists pgcrypto;

create table public.games (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  thumbnail_url text,
  is_featured boolean default false,
  created_at timestamptz default now()
);

create table public.redeem_codes (
  id uuid primary key default gen_random_uuid(),
  game_id uuid references public.games(id) on delete cascade,
  code text not null,
  reward_description text,
  status text default 'unverified'
    check (status in ('active','expired','unverified')),
  confidence numeric(5,2),
  first_seen_at timestamptz default now(),
  last_seen_at timestamptz default now(),
  last_checked_at timestamptz,
  expires_at timestamptz,
  verification_note text,
  created_at timestamptz default now(),
  unique (game_id, code)
);

create table public.code_sources (
  id uuid primary key default gen_random_uuid(),
  code_id uuid references public.redeem_codes(id) on delete cascade,
  source_type text not null,
  source_name text,
  source_url text not null,
  published_at timestamptz,
  discovered_at timestamptz default now(),
  evidence_summary text,
  unique (code_id, source_url)
);

create index idx_codes_game_status
on public.redeem_codes(game_id, status);

create index idx_sources_code
on public.code_sources(code_id);

alter table public.games enable row level security;
alter table public.redeem_codes enable row level security;
alter table public.code_sources enable row level security;

create policy "Public read games"
on public.games for select using (true);

create policy "Public read codes"
on public.redeem_codes for select using (true);

create policy "Public read sources"
on public.code_sources for select using (true);
