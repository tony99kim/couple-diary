-- 2026-12-13: 마음 기능 더하기 (Supabase > SQL Editor에서 한 번 실행, 여러 번 실행해도 안전해요)
-- 이거 필요해, 에너지·사랑 게이지
alter table public.profiles add column if not exists mood_need text check (char_length(mood_need) <= 100);
alter table public.profiles add column if not exists mood_energy smallint check (mood_energy between 1 and 5);
alter table public.profiles add column if not exists mood_love smallint check (mood_love between 1 and 5);
alter table public.mood_logs add column if not exists need text;
alter table public.mood_logs add column if not exists energy smallint;
alter table public.mood_logs add column if not exists love smallint;

-- 마음 반응(안아주기 등), 챙겨줬어, 보고 싶어 콕 찌르기
create table if not exists public.mood_pings (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('react', 'care', 'poke')),
  value text check (char_length(value) <= 20),
  created_at timestamptz not null default now()
);
create index if not exists mood_pings_idx on public.mood_pings (created_at desc);
alter table public.mood_pings enable row level security;
drop policy if exists "mood pings read" on public.mood_pings;
create policy "mood pings read" on public.mood_pings for select to authenticated using (true);
drop policy if exists "mood pings insert own" on public.mood_pings;
create policy "mood pings insert own" on public.mood_pings for insert to authenticated
  with check (from_id = auth.uid() and to_id <> auth.uid());
drop policy if exists "mood pings delete own" on public.mood_pings;
create policy "mood pings delete own" on public.mood_pings for delete to authenticated using (from_id = auth.uid());
grant select, insert, delete on public.mood_pings to authenticated;
