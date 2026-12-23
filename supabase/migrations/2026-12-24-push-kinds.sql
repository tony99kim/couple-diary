-- ── 알림을 종류별로 켜고 끄기 (2026-12-24) ──
-- 사람마다 "끈 종류"만 한 줄씩 남겨요. 줄이 없으면 켜진 거예요.
-- 상대가 알 수 없게 나만 볼 수 있고, 실시간(supabase_realtime)에 넣지 마세요.
create table if not exists public.push_off (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind ~ '^[a-z]{1,20}$'),
  primary key (user_id, kind)
);
alter table public.push_off enable row level security;
drop policy if exists "push off own" on public.push_off;
create policy "push off own" on public.push_off for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.push_off from anon;
grant select, insert, update, delete on public.push_off to authenticated;
-- 알림을 보낼 때 서버가 읽어요
grant select on public.push_off to service_role;
