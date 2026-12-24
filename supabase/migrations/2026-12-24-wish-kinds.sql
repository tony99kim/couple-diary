-- ── 위시 분류: 새로 만들기, 순서와 숨기기 (2026-12-24) ──
-- 새 표 두 개를 만들고 위시에 칸 하나를 더해요. 지금 있는 위시는 바뀌지 않아요. 여러 번 실행해도 괜찮아요.
begin;
set local lock_timeout = '10s';

-- 직접 만든 분류. 위시처럼 둘 다 보고 고치고 지워요.
create table if not exists public.wish_kinds (
  key text primary key check (key ~ '^c_[a-z0-9]{8,20}$'),
  couple_id uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  -- 만든 사람이 탈퇴해도 상대의 위시가 남아 있을 수 있어서 분류는 남겨요
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  label text not null check (char_length(label) between 1 and 12),
  emoji text not null check (char_length(emoji) between 1 and 12),
  created_at timestamptz not null default now()
);
create index if not exists wish_kinds_couple_idx on public.wish_kinds (couple_id, created_at);
alter table public.wish_kinds enable row level security;
drop policy if exists "wish kinds read" on public.wish_kinds;
create policy "wish kinds read" on public.wish_kinds for select to authenticated using (couple_id = (select public.my_couple_id()));
drop policy if exists "wish kinds insert own" on public.wish_kinds;
create policy "wish kinds insert own" on public.wish_kinds for insert to authenticated
  with check (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));
drop policy if exists "wish kinds update" on public.wish_kinds;
create policy "wish kinds update" on public.wish_kinds for update to authenticated
  using (couple_id = (select public.my_couple_id())) with check (couple_id = (select public.my_couple_id()));
drop policy if exists "wish kinds delete" on public.wish_kinds;
create policy "wish kinds delete" on public.wish_kinds for delete to authenticated using (couple_id = (select public.my_couple_id()));
revoke all on public.wish_kinds from anon, authenticated;
grant select, insert, delete on public.wish_kinds to authenticated;
grant update (label, emoji) on public.wish_kinds to authenticated;

-- 사람마다 하나: 탭 순서와 숨김. 상대가 알 수 없게 나만 볼 수 있고, 실시간(supabase_realtime)에 넣지 마세요.
create table if not exists public.wish_settings (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  tabs jsonb not null check (jsonb_typeof(tabs) = 'array' and pg_column_size(tabs) < 10000)
);
alter table public.wish_settings enable row level security;
drop policy if exists "wish settings own" on public.wish_settings;
create policy "wish settings own" on public.wish_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.wish_settings from anon;
grant select, insert, update, delete on public.wish_settings to authenticated;

-- 직접 만든 분류("c_"로 시작)에도 위시를 담을 수 있게
alter table public.wishes drop constraint if exists wishes_kind_check;
alter table public.wishes add constraint wishes_kind_check
  check (kind in ('place', 'food', 'gift', 'like') or kind ~ '^c_[a-z0-9]{8,20}$');
-- 위시가 담긴 분류는 지워지지 않게 이어 둬요 (분류를 지우는 순간 상대가 담아도 위시가 길을 잃지 않아요).
-- 공간을 통째로 지울 때는 분류와 위시가 함께 지워지니까, 확인은 맨 끝에 해요.
alter table public.wishes add column if not exists custom_kind text
  generated always as (case when kind like 'c\_%' then kind end) stored;
create index if not exists wishes_custom_kind_idx on public.wishes (custom_kind) where custom_kind is not null;
alter table public.wishes drop constraint if exists wishes_custom_kind_fkey;
alter table public.wishes add constraint wishes_custom_kind_fkey
  foreign key (custom_kind) references public.wish_kinds (key) deferrable initially deferred;

-- 한 사람이 쓴 것을 다른 공간으로 옮겨요. only_private면 나만 보기·임시저장 일기만 (위시 분류를 더했어요)
create or replace function public.move_solo_rows(who uuid, src uuid, dst uuid, only_private boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if src = dst then return; end if;
  update public.diaries set couple_id = dst where couple_id = src and author_id = who and (not only_private or is_private or is_draft);
  if only_private then return; end if;
  update public.wishes set couple_id = dst where couple_id = src and author_id = who;
  update public.wish_kinds set couple_id = dst where couple_id = src and author_id = who;
  update public.plans set couple_id = dst where couple_id = src and author_id = who;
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

-- 상대가 분류를 만들거나 바꾸거나 지우면 열려 있는 화면에도 바로
drop trigger if exists touch_couples on public.wish_kinds;
create trigger touch_couples after delete on public.wish_kinds referencing old table as gone for each statement execute function public.touch_couples();
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'wish_kinds') then
    alter publication supabase_realtime add table public.wish_kinds;
  end if;
end $$;
commit;
