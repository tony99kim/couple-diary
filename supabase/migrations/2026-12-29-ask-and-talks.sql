-- ── 오늘 어때?, 이따 말해줄게 (2026-12-29) ──
-- 새 표 하나를 만들고 마음 신호(mood_pings)에 "물어보기" 종류를 더해요. 지금 있는 기록은 바뀌지 않아요. 여러 번 실행해도 괜찮아요.
begin;
set local lock_timeout = '10s';

-- "오늘 어때?" 물어보기
alter table public.mood_pings drop constraint if exists mood_pings_kind_check;
alter table public.mood_pings add constraint mood_pings_kind_check check (kind in ('react', 'care', 'poke', 'ask'));

-- 만나거나 통화할 때 할 얘기. 제목만 적어요.
create table if not exists public.talks (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  -- 상대가 "궁금해!"를 누른 때
  wanted_at timestamptz,
  -- 얘기를 듣거나 말한 때. 있으면 목록에서 빠져요.
  heard_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists talks_couple_idx on public.talks (couple_id, created_at) where heard_at is null;
create index if not exists talks_author_idx on public.talks (author_id);
alter table public.talks enable row level security;
drop policy if exists "talks read" on public.talks;
create policy "talks read" on public.talks for select to authenticated using (couple_id = (select public.my_couple_id()));
drop policy if exists "talks insert own" on public.talks;
create policy "talks insert own" on public.talks for insert to authenticated
  with check (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));
-- "궁금해!"와 "들었어"는 상대도 눌러요. 제목은 아무도 바꿀 수 없어요 (아래 grant).
drop policy if exists "talks update" on public.talks;
create policy "talks update" on public.talks for update to authenticated
  using (couple_id = (select public.my_couple_id())) with check (couple_id = (select public.my_couple_id()));
drop policy if exists "talks delete own" on public.talks;
create policy "talks delete own" on public.talks for delete to authenticated
  using (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));
revoke all on public.talks from anon, authenticated;
grant select, insert, delete on public.talks to authenticated;
grant update (wanted_at, heard_at) on public.talks to authenticated;

-- 한 사람이 쓴 것을 다른 공간으로 옮겨요. only_private면 나만 보기·임시저장 일기만 (말해줄 얘기를 더했어요)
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

-- 상대가 담거나 누르면 열려 있는 화면에도 바로
drop trigger if exists touch_couples on public.talks;
create trigger touch_couples after delete on public.talks referencing old table as gone for each statement execute function public.touch_couples();
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'talks') then
    alter publication supabase_realtime add table public.talks;
  end if;
end $$;
commit;
