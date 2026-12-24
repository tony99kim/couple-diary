-- ── 도트 친구 (2026-12-24) ──
-- 마음 칸에서 걸어 다니는 캐릭터. 줄이 있는 사람에게만 보이고, 앱에서는 줄을 만들 수 없어요 (다른 커플에게는 없는 기능).
-- 캐릭터 그림(sheet)은 공개 저장소에 올리지 않아요. 새 표만 만들고, 지금 있는 기록은 건드리지 않아요. 여러 번 실행해도 괜찮아요.
begin;
set local lock_timeout = '10s';

create table if not exists public.dot_friends (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  sheet jsonb not null check (jsonb_typeof(sheet) = 'array'),
  skin text not null check (char_length(skin) <= 20),
  prop text not null default 'none' check (char_length(prop) <= 20),
  bg text not null default 'auto' check (char_length(bg) <= 20)
);
alter table public.dot_friends enable row level security;

-- 나와 지금 연결된 상대 것만 읽고, 고치는 건 내 것의 옷·장식·배경만
drop policy if exists "dot friends read" on public.dot_friends;
create policy "dot friends read" on public.dot_friends for select to authenticated
  using (user_id = (select auth.uid()) or public.is_partner(user_id));
drop policy if exists "dot friends update own" on public.dot_friends;
create policy "dot friends update own" on public.dot_friends for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.dot_friends from anon, authenticated;
grant select on public.dot_friends to authenticated;
grant update (skin, prop, bg) on public.dot_friends to authenticated;

-- 상대가 꾸미면 내 화면에도 바로
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dot_friends') then
    alter publication supabase_realtime add table public.dot_friends;
  end if;
end $$;
commit;
