-- ── 캐릭터가 말하는 유행어 (2026-12-30) ──
-- 새 표 하나를 만들어요. 지금 있는 기록은 바뀌지 않아요. 여러 번 실행해도 괜찮아요.
begin;
set local lock_timeout = '10s';

create table if not exists public.dot_lines (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 20),
  -- 누구의 캐릭터가 말하는지. 없으면 둘 다
  says uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists dot_lines_couple_idx on public.dot_lines (couple_id, created_at);
alter table public.dot_lines enable row level security;
drop policy if exists "dot lines read" on public.dot_lines;
create policy "dot lines read" on public.dot_lines for select to authenticated using (couple_id = (select public.my_couple_id()));
-- 캐릭터가 있는 사람만 더해요
drop policy if exists "dot lines insert" on public.dot_lines;
create policy "dot lines insert" on public.dot_lines for insert to authenticated with check (
  author_id = (select auth.uid())
  and couple_id = (select public.my_couple_id())
  and (says is null or says = (select auth.uid()) or public.is_partner(says))
  and exists (select 1 from public.dot_friends d where d.user_id = (select auth.uid()))
);
-- 지우는 건 둘 다 돼요
drop policy if exists "dot lines delete" on public.dot_lines;
create policy "dot lines delete" on public.dot_lines for delete to authenticated using (couple_id = (select public.my_couple_id()));
revoke all on public.dot_lines from anon, authenticated;
grant select, insert, delete on public.dot_lines to authenticated;

-- 한 사람이 쓴 것을 다른 공간으로 옮겨요 (유행어를 더했어요)
create or replace function public.move_solo_rows(who uuid, src uuid, dst uuid, only_private boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if src = dst then return; end if;
  update public.diaries set couple_id = dst where couple_id = src and author_id = who and (not only_private or is_private or is_draft);
  if only_private then return; end if;
  update public.wishes set couple_id = dst where couple_id = src and author_id = who;
  update public.wish_kinds set couple_id = dst where couple_id = src and author_id = who;
  update public.plans set couple_id = dst where couple_id = src and author_id = who;
  update public.talks set couple_id = dst where couple_id = src and author_id = who;
  update public.dot_lines set couple_id = dst where couple_id = src and author_id = who;
  update public.feedback set couple_id = dst where couple_id = src and author_id = who;
  update public.reactions set couple_id = dst where couple_id = src and user_id = who;
  update public.mood_logs set couple_id = dst where couple_id = src and user_id = who;
  -- 다시 연결했을 때 같은 날 기도·답이 예전 공간에 이미 있으면 예전 것을 보여 줘요 (새것도 지우지는 않아요)
  update public.prayers t set couple_id = dst where couple_id = src and author_id = who
    and not exists (select 1 from public.prayers o where o.couple_id = dst and o.author_id = who and o.for_date = t.for_date);
  update public.answers t set couple_id = dst where couple_id = src and user_id = who
    and not exists (select 1 from public.answers o where o.couple_id = dst and o.user_id = who and o.question_date = t.question_date);
end $$;
revoke execute on function public.move_solo_rows(uuid, uuid, uuid, boolean) from public, anon, authenticated;

-- 상대가 더하거나 지우면 열려 있는 화면에도 바로
drop trigger if exists touch_couples on public.dot_lines;
create trigger touch_couples after delete on public.dot_lines referencing old table as gone for each statement execute function public.touch_couples();
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dot_lines') then
    alter publication supabase_realtime add table public.dot_lines;
  end if;
end $$;
commit;
