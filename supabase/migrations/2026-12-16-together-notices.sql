-- 2026-12-16: 사귄 날 + 알림함 (Supabase > SQL Editor에서 한 번 실행, 여러 번 실행해도 안전해요)

-- ── 사귄 날: 두 사람 프로필에 같은 날짜로 저장 ──
alter table public.profiles add column if not exists together_since date;

-- 한 사람이 정하면 둘 다 같은 날로 바뀌어요 (상대 프로필은 직접 못 고치니 함수로)
create or replace function public.set_together_since(d date)
returns void language sql security definer set search_path = public as $$
  -- Supabase API는 WHERE 없는 UPDATE를 막아요 (safeupdate)
  update public.profiles set together_since = d where id is not null;
$$;
revoke execute on function public.set_together_since(date) from public, anon;
grant execute on function public.set_together_since(date) to authenticated;

-- ── 알림함: 상대에게 간 알림을 앱 안에도 남겨요 ──
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  to_id uuid not null references public.profiles (id) on delete cascade,
  from_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) <= 200),
  body text check (char_length(body) <= 300),
  url text check (char_length(url) <= 200),
  tag text check (char_length(tag) <= 100),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notices_to_idx on public.notices (to_id, created_at desc);
alter table public.notices enable row level security;
drop policy if exists "notices read own" on public.notices;
create policy "notices read own" on public.notices for select to authenticated
  using (to_id = auth.uid() or from_id = auth.uid());
drop policy if exists "notices send" on public.notices;
create policy "notices send" on public.notices for insert to authenticated
  with check (from_id = auth.uid() and to_id <> auth.uid());
-- 보낸 사람은 같은 종류의 안 읽은 알림을 새것으로 바꾸고, 받은 사람은 읽음 표시만
drop policy if exists "notices update" on public.notices;
create policy "notices update" on public.notices for update to authenticated
  using (to_id = auth.uid() or from_id = auth.uid())
  with check (to_id = auth.uid() or from_id = auth.uid());
drop policy if exists "notices delete own" on public.notices;
create policy "notices delete own" on public.notices for delete to authenticated using (to_id = auth.uid());
grant select, insert, update, delete on public.notices to authenticated;
