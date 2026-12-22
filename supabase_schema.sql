-- Supabase PostgreSQL Schema for Chặt Heo & Lô Tô Realtime Multiplayer
-- Run this script in the Supabase SQL Editor (Dashboard > SQL Editor)

-- 1. Enable UUID Extension
create extension if not exists "uuid-ossp";

-- 2. Profiles Table (Authenticated players, avatar, stats)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  nickname text not null default 'Game Thủ',
  avatar text default '😎',
  coins bigint default 50000,
  games_played integer default 0,
  games_won integer default 0,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- 3. Game Rooms Table (Supports Multiple Rooms across Tiến Lên & Lô Tô)
create table if not exists public.rooms (
  id text primary key, -- room code, e.g. HEO-8888 or LOTO-6868
  name text not null,
  game_type text not null default 'tienlen' check (game_type in ('tienlen', 'loto')),
  host_id text not null,
  host_name text not null default 'Chủ Phòng',
  host_avatar text default '👑',
  max_players integer default 4,
  player_count integer default 1,
  bet_amount integer default 1000,
  turn_time integer default 20,
  draw_interval integer default 5, -- Lô Tô auto-draw seconds
  game_mode text default 'nhat_nhi_ba_bet',
  is_private boolean default false,
  password text default '',
  allow_bots boolean default true,
  status text default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

create index if not exists idx_rooms_status_game_type on public.rooms(status, game_type);
create index if not exists idx_rooms_host_id on public.rooms(host_id);

-- 4. Match History / Log Table
create table if not exists public.match_history (
  id uuid default uuid_generate_v4() primary key,
  room_id text references public.rooms(id) on delete cascade,
  game_type text default 'tienlen',
  winner_id text not null,
  scores jsonb default '[]'::jsonb,
  played_at timestamp with time zone default timezone('utc'::text, now())
);

-- 5. Row Level Security (RLS) following Supabase security best practices
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.match_history enable row level security;

-- Profiles RLS: authenticated users can read profiles and manage their own profile
create policy "Authenticated users can read profiles"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Rooms RLS: authenticated users can list, create, update, and clean up rooms they host
create policy "Authenticated users can read rooms"
  on public.rooms for select
  to authenticated
  using (true);

create policy "Authenticated users can create rooms"
  on public.rooms for insert
  to authenticated
  with check ((select auth.uid())::text = host_id);

create policy "Host can update room"
  on public.rooms for update
  to authenticated
  using ((select auth.uid())::text = host_id)
  with check ((select auth.uid())::text = host_id);

create policy "Host can delete room"
  on public.rooms for delete
  to authenticated
  using ((select auth.uid())::text = host_id);

-- Match history RLS
create policy "Authenticated users can read match_history"
  on public.match_history for select
  to authenticated
  using (true);

create policy "Authenticated users can insert match_history"
  on public.match_history for insert
  to authenticated
  with check ((select auth.uid()) is not null);

-- Enable Supabase Realtime for rooms table
alter publication supabase_realtime add table public.rooms;
