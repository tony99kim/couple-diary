-- 우리 교환일기 DB 스키마
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 하세요. 여러 번 실행해도 안전해요.
-- 가입은 먼저 가입한 두 사람까지만 돼서, "로그인한 사람" = 우리 둘이에요.

-- ── 가입은 먼저 가입한 두 사람까지만 ─────────────────────
-- 둘이 가입하면 그 뒤 가입은 DB에서 막혀요. 계정을 지우면 다시 자리가 생겨요.
drop table if exists public.allowed_emails;

create or replace function public.check_allowed_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from auth.users) >= 2 then
    raise exception 'signup closed: this diary is for two people only';
  end if;
  return new;
end;
$$;

drop trigger if exists check_allowed_email on auth.users;
create trigger check_allowed_email
  before insert on auth.users
  for each row execute function public.check_allowed_email();

-- ── 프로필 + 지금 내 마음 ────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text,
  mood_emoji text,
  mood_text text,
  mood_updated_at timestamptz
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 이미 만들어 둔 계정도 프로필 생성
insert into public.profiles (id, nickname)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- ── 교환일기 ─────────────────────────────────────────
create table if not exists public.diaries (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text,
  content text not null,
  is_private boolean not null default false,
  is_draft boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.diaries add column if not exists is_draft boolean not null default false;
create index if not exists diaries_created_at_idx on public.diaries (created_at desc);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  diary_id uuid not null references public.diaries (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
alter table public.comments add column if not exists edited_at timestamptz;
create index if not exists comments_diary_idx on public.comments (diary_id, created_at);

-- ── 오늘의 기도 한 줄 (한국 날짜 기준 하루 한 개) ──────────
create table if not exists public.prayers (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null,
  for_date date not null default (now() at time zone 'Asia/Seoul')::date,
  created_at timestamptz not null default now(),
  unique (author_id, for_date)
);

-- ── 위시리스트 (가고 싶은 곳 / 먹고 싶은 것 / 받고 싶은 선물 / 좋아하는 것) ──
create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('place', 'food', 'gift', 'like')),
  title text not null,
  url text,
  memo text,
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
-- 위시 개선 칸(동네·♥·가격대·별점·또 가고 싶어요)과 몰래 찜 표는 migrations/2026-12-22-wish-plus.sql, 데이트/여행(trip)은 2026-12-22-wish-trip.sql
create index if not exists wishes_kind_idx on public.wishes (kind, done, created_at desc);

-- ── 푸시 알림 구독 ─────────────────────────────────────
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- ── 권한 (RLS) ───────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.diaries enable row level security;
alter table public.comments enable row level security;
alter table public.prayers enable row level security;
alter table public.wishes enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- 일기: 함께 보기 일기는 둘 다, 나만 보기·임시저장 일기는 쓴 사람만
drop policy if exists "diaries read" on public.diaries;
create policy "diaries read" on public.diaries for select to authenticated
  using ((not is_private and not is_draft) or author_id = auth.uid());
drop policy if exists "diaries insert own" on public.diaries;
create policy "diaries insert own" on public.diaries for insert to authenticated
  with check (author_id = auth.uid());
drop policy if exists "diaries update own" on public.diaries;
create policy "diaries update own" on public.diaries for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
drop policy if exists "diaries delete own" on public.diaries;
create policy "diaries delete own" on public.diaries for delete to authenticated
  using (author_id = auth.uid());

-- 댓글: 볼 수 있는 일기에만
drop policy if exists "comments read" on public.comments;
create policy "comments read" on public.comments for select to authenticated
  using (exists (select 1 from public.diaries d where d.id = diary_id));
drop policy if exists "comments insert" on public.comments;
create policy "comments insert" on public.comments for insert to authenticated
  with check (author_id = auth.uid() and exists (select 1 from public.diaries d where d.id = diary_id));
drop policy if exists "comments delete own" on public.comments;
create policy "comments delete own" on public.comments for delete to authenticated
  using (author_id = auth.uid());
drop policy if exists "comments update own" on public.comments;
create policy "comments update own" on public.comments for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

-- 기도: 둘 다 읽고, 자기 것만 쓰기
drop policy if exists "prayers read" on public.prayers;
create policy "prayers read" on public.prayers for select to authenticated using (true);
drop policy if exists "prayers insert own" on public.prayers;
create policy "prayers insert own" on public.prayers for insert to authenticated
  with check (author_id = auth.uid());
drop policy if exists "prayers update own" on public.prayers;
create policy "prayers update own" on public.prayers for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

-- 위시리스트: 둘이 함께 쓰는 목록 (고치기·다녀옴 체크·삭제 모두 둘 다)
drop policy if exists "wishes read" on public.wishes;
create policy "wishes read" on public.wishes for select to authenticated using (true);
drop policy if exists "wishes insert own" on public.wishes;
create policy "wishes insert own" on public.wishes for insert to authenticated
  with check (author_id = auth.uid());
drop policy if exists "wishes update" on public.wishes;
create policy "wishes update" on public.wishes for update to authenticated using (true) with check (true);
drop policy if exists "wishes delete own" on public.wishes;
drop policy if exists "wishes delete" on public.wishes;
create policy "wishes delete" on public.wishes for delete to authenticated using (true);

-- 푸시 구독: 자기 것만 (알림 발송은 서버가 secret key로 읽어요)
drop policy if exists "push own" on public.push_subscriptions;
create policy "push own" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── Data API 권한 (프로젝트 생성 때 자동 부여를 껐을 때 대비) ──────────
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- ════════════════════════════════════════════════════════
-- 추가 기능 (사진, 반응, 기분 기록, 오늘의 질문, 데이트 기록)
-- ════════════════════════════════════════════════════════

-- ── 사진: diaries.photos / wishes.photos 에 저장소 경로 배열 ──
alter table public.diaries add column if not exists photos text[] not null default '{}';
alter table public.wishes add column if not exists photos text[] not null default '{}';
alter table public.wishes add column if not exists review text;
alter table public.wishes add column if not exists visited_on date;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- 사진 보기: 내가 올린 사진, 함께 보는 일기의 사진, 위시 추억 사진만.
-- (나만 보기·임시저장 일기의 사진은 상대가 저장소를 직접 뒤져도 안 보여요. 미리보기는 uid/thumb/파일 이름이에요.)
drop policy if exists "photos read" on storage.objects;
create policy "photos read" on storage.objects for select to authenticated
  using (
    bucket_id = 'photos' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.diaries d
        where not d.is_private and not d.is_draft
          and replace(name, '/thumb/', '/') = any (d.photos)
      )
      or exists (
        select 1 from public.wishes w
        where replace(name, '/thumb/', '/') = any (w.photos)
      )
    )
  );
drop policy if exists "photos upload own" on storage.objects;
create policy "photos upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos delete own" on storage.objects;
create policy "photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and owner = auth.uid());

-- ── 하트 반응 (일기 / 기도) ─────────────────────────────
create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('diary', 'prayer')),
  target_id uuid not null,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (target_type, target_id, user_id)
);
alter table public.reactions enable row level security;
drop policy if exists "reactions read" on public.reactions;
create policy "reactions read" on public.reactions for select to authenticated using (true);
drop policy if exists "reactions own" on public.reactions;
create policy "reactions own" on public.reactions for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "reactions delete own" on public.reactions;
create policy "reactions delete own" on public.reactions for delete to authenticated using (user_id = auth.uid());

-- ── 기분 기록 ─────────────────────────────────────────
create table if not exists public.mood_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji text,
  text text,
  created_at timestamptz not null default now()
);
create index if not exists mood_logs_idx on public.mood_logs (user_id, created_at desc);
alter table public.mood_logs enable row level security;
drop policy if exists "mood logs read" on public.mood_logs;
create policy "mood logs read" on public.mood_logs for select to authenticated using (true);
drop policy if exists "mood logs insert own" on public.mood_logs;
create policy "mood logs insert own" on public.mood_logs for insert to authenticated with check (user_id = auth.uid());

-- ── 오늘의 질문 답변 (내가 답해야 상대 답이 보여요) ────────────
create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  question_date date not null default (now() at time zone 'Asia/Seoul')::date,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  unique (question_date, user_id)
);
alter table public.answers enable row level security;

create or replace function public.has_answered(d date)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.answers where question_date = d and user_id = auth.uid());
$$;

-- 누가 답했는지만 알려 주는 함수 (내용은 RLS로 가려져요)
create or replace function public.answered_users(d date)
returns setof uuid language sql security definer set search_path = public stable as $$
  select user_id from public.answers where question_date = d;
$$;

drop policy if exists "answers read" on public.answers;
create policy "answers read" on public.answers for select to authenticated
  using (user_id = auth.uid() or public.has_answered(question_date));
drop policy if exists "answers insert own" on public.answers;
create policy "answers insert own" on public.answers for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "answers update own" on public.answers;
create policy "answers update own" on public.answers for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on all tables in schema public to authenticated;

-- 로그인 안 한 사람은 DB 함수를 부를 수 없게 (누가 답했는지 같은 정보가 밖으로 새지 않게)
revoke execute on function public.has_answered(date) from public, anon;
revoke execute on function public.answered_users(date) from public, anon;
grant execute on function public.has_answered(date) to authenticated;
grant execute on function public.answered_users(date) to authenticated;

-- ── 의견 보내기 (2026-12-12) ──────────────────────────
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('idea', 'bug', 'review')),
  content text not null check (char_length(content) <= 2000),
  photos text[] not null default '{}',
  status text not null default 'new' check (status in ('new', 'doing', 'done')),
  reply text check (char_length(reply) <= 500),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists feedback_idx on public.feedback (status, created_at desc);
alter table public.feedback enable row level security;
drop policy if exists "feedback read" on public.feedback;
create policy "feedback read" on public.feedback for select to authenticated using (true);
drop policy if exists "feedback insert own" on public.feedback;
create policy "feedback insert own" on public.feedback for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "feedback update" on public.feedback;
create policy "feedback update" on public.feedback for update to authenticated using (true) with check (true);
drop policy if exists "feedback delete own" on public.feedback;
create policy "feedback delete own" on public.feedback for delete to authenticated using (author_id = auth.uid());
grant select, insert, update, delete on public.feedback to authenticated;
-- (사진 보기 권한은 migrations/2026-12-12-feedback.sql 참고)

-- ── 마음 더하기 (2026-12-13) ──────────────────────────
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

-- 마음 실시간 반영 (2026-12-20)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;

-- ── 상대방 노트 (2026-12-23): 상대에 대해 나만 보게 적어 두는 노트 ──
-- 주의: 이 표는 실시간(supabase_realtime)에 넣지 마세요. 실시간의 "삭제" 신호는 읽기 권한과 상관없이 상대에게도 가요.

create table if not exists public.partner_notes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('like', 'dislike', 'info', 'moment', 'idea', 'promise', 'letter')),
  label text check (char_length(label) <= 20),
  content text not null check (char_length(content) between 1 and 5000),
  pinned boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists partner_notes_idx on public.partner_notes (author_id, created_at desc);

-- 읽기·쓰기·고치기·지우기 모두 쓴 사람만
alter table public.partner_notes enable row level security;
drop policy if exists "partner notes own" on public.partner_notes;
create policy "partner notes own" on public.partner_notes for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
revoke all on public.partner_notes from anon;
grant select, insert, update, delete on public.partner_notes to authenticated;

-- ── 노트 순서 바꾸기 (2026-12-23): 꾹 눌러 옮긴 순서를 저장해요. 큰 값이 위예요 ──

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'partner_notes' and column_name = 'sort'
  ) then
    alter table public.partner_notes add column sort double precision;
    -- 지금 보이는 순서 그대로 (새것이 위)
    update public.partner_notes set sort = extract(epoch from created_at);
    alter table public.partner_notes alter column sort set default extract(epoch from clock_timestamp());
    alter table public.partner_notes alter column sort set not null;
  end if;
end $$;

-- 받은 순서대로 한 번에 저장해요. 권한(RLS)은 부른 사람 그대로라 내 노트만 바뀌어요.
create or replace function public.reorder_partner_notes(ids uuid[])
returns void language sql security invoker set search_path = public as $$
  with top as (select max(sort) as s from public.partner_notes where id = any (ids))
  update public.partner_notes n
  set sort = top.s - (o.ord - 1) * 0.001
  from unnest(ids) with ordinality as o(id, ord), top
  where n.id = o.id;
$$;
revoke execute on function public.reorder_partner_notes(uuid[]) from public, anon;
grant execute on function public.reorder_partner_notes(uuid[]) to authenticated;

-- ── 노트 분류 바꾸기, 노트를 위시·일기로 옮기기 (2026-12-24) ──

-- 직접 만든 분류("c_"로 시작)도 담을 수 있게
alter table public.partner_notes drop constraint if exists partner_notes_kind_check;
alter table public.partner_notes add constraint partner_notes_kind_check
  check (kind in ('like', 'dislike', 'info', 'moment', 'idea', 'promise', 'letter') or kind ~ '^c_[a-z0-9]{8,20}$');

-- 사람마다 하나: 분류의 순서, 이름, 숨김. 노트처럼 나만 볼 수 있고, 실시간(supabase_realtime)에 넣지 마세요.
create table if not exists public.note_settings (
  author_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  kinds jsonb not null check (jsonb_typeof(kinds) = 'array' and pg_column_size(kinds) < 20000),
  updated_at timestamptz not null default now()
);
alter table public.note_settings enable row level security;
drop policy if exists "note settings own" on public.note_settings;
create policy "note settings own" on public.note_settings for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
revoke all on public.note_settings from anon;
grant select, insert, update, delete on public.note_settings to authenticated;

-- 옮기기는 "노트 지우기 + 새로 담기"를 한 번에 해요. 하나라도 안 되면 둘 다 없던 일이 되고, 두 번 눌러도 한 번만 옮겨져요.
-- 권한(RLS)은 부른 사람 그대로예요. 그 사이 고쳤거나 지운 노트면 아무것도 안 하고 null을 돌려줘요.
create or replace function public.move_note_to_wish(
  note_id uuid, base timestamptz, w_kind text, w_title text, w_url text, w_memo text, w_trip boolean
) returns uuid language plpgsql security invoker set search_path = public as $$
declare new_id uuid;
begin
  delete from public.partner_notes where id = note_id and author_id = auth.uid() and updated_at = base;
  if not found then return null; end if;
  insert into public.wishes (kind, title, url, memo, trip)
  values (w_kind, w_title, w_url, w_memo, w_trip) returning id into new_id;
  return new_id;
end $$;

-- 일기는 임시저장으로 담겨서, 직접 올리기 전에는 상대가 볼 수 없어요
create or replace function public.move_note_to_diary(note_id uuid, base timestamptz)
returns uuid language plpgsql security invoker set search_path = public as $$
declare body text; new_id uuid;
begin
  delete from public.partner_notes where id = note_id and author_id = auth.uid() and updated_at = base
  returning content into body;
  if not found then return null; end if;
  insert into public.diaries (content, is_draft) values (body, true) returning id into new_id;
  return new_id;
end $$;

revoke execute on function public.move_note_to_wish(uuid, timestamptz, text, text, text, text, boolean) from public, anon;
revoke execute on function public.move_note_to_diary(uuid, timestamptz) from public, anon;
grant execute on function public.move_note_to_wish(uuid, timestamptz, text, text, text, text, boolean) to authenticated;
grant execute on function public.move_note_to_diary(uuid, timestamptz) to authenticated;

-- ── 데이트·여행 일정표 (2026-12-24) ──
-- 위시처럼 둘 다 보고 고치고 지울 수 있어요. 여러 번 실행해도 괜찮아요.
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  start_on date,
  days int not null default 1 check (days between 1 and 14),
  -- 어느 위시에서 시작했는지. 위시를 지워도 일정은 남아요.
  wish_id uuid references public.wishes (id) on delete set null,
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and pg_column_size(items) < 300000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists plans_wish_idx on public.plans (wish_id);
alter table public.plans enable row level security;
drop policy if exists "plans read" on public.plans;
create policy "plans read" on public.plans for select to authenticated using (true);
drop policy if exists "plans insert own" on public.plans;
create policy "plans insert own" on public.plans for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "plans update" on public.plans;
create policy "plans update" on public.plans for update to authenticated using (true) with check (true);
drop policy if exists "plans delete" on public.plans;
create policy "plans delete" on public.plans for delete to authenticated using (true);
revoke all on public.plans from anon;
grant select, insert, update, delete on public.plans to authenticated;

-- 상대가 고치면 열려 있는 화면이 바로 바뀌게
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'plans'
  ) then
    alter publication supabase_realtime add table public.plans;
  end if;
end $$;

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

-- ── 생리 달력 (2026-12-24) ──
-- 세 표 모두 쓴 사람만 읽고 쓸 수 있어요. 상대는 아래 partner_cycle()로, 공개하기로 한 것만 봐요.
-- 주의: 이 표들은 실시간(supabase_realtime)에 넣지 마세요. 실시간의 "삭제" 신호는 읽기 권한과 상관없이 상대에게도 가요.
-- 여러 번 실행해도 괜찮아요.

-- 사람마다 하나: 평소 주기와 공개 범위. 공개는 모두 꺼진 채로 시작해요.
create table if not exists public.cycle_settings (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  usual_cycle smallint check (usual_cycle between 15 and 60),
  usual_period smallint not null default 5 check (usual_period between 1 and 14),
  -- 배란일·가임기를 계산해서 보여 줄지 (피임약을 먹으면 맞지 않아서 끌 수 있어요)
  track_ovulation boolean not null default true,
  share_dates boolean not null default false,
  share_ovulation boolean not null default false,
  share_symptoms boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.cycle_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  start_on date not null,
  end_on date check (end_on between start_on and start_on + 30),
  unique (user_id, start_on)
);

create table if not exists public.cycle_logs (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  flow smallint check (flow between 1 and 3),
  pain smallint check (pain between 0 and 3),
  symptoms text[] not null default '{}' check (cardinality(symptoms) <= 20),
  moods text[] not null default '{}' check (cardinality(moods) <= 20),
  memo text check (char_length(memo) <= 500),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.cycle_settings enable row level security;
alter table public.cycle_periods enable row level security;
alter table public.cycle_logs enable row level security;
drop policy if exists "cycle settings own" on public.cycle_settings;
create policy "cycle settings own" on public.cycle_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "cycle periods own" on public.cycle_periods;
create policy "cycle periods own" on public.cycle_periods for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "cycle logs own" on public.cycle_logs;
create policy "cycle logs own" on public.cycle_logs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.cycle_settings, public.cycle_periods, public.cycle_logs from anon;
grant select, insert, update, delete on public.cycle_settings, public.cycle_periods, public.cycle_logs to authenticated;
-- 예정일 전 알림을 보낼 때 서버가 읽어요
grant select on public.cycle_settings, public.cycle_periods to service_role;

-- 상대가 볼 수 있는 것만 골라서 돌려줘요. 공개한 게 없으면 기록을 안 하는 것과 똑같이 null이에요.
-- 양, 기분, 메모는 어떤 설정이어도 나가지 않아요.
create or replace function public.partner_cycle()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'dates', s.share_dates,
    'ovulation', s.share_dates and s.share_ovulation and s.track_ovulation,
    'symptoms', s.share_symptoms,
    'usual_cycle', case when s.share_dates then s.usual_cycle end,
    'usual_period', case when s.share_dates then s.usual_period end,
    'periods', case when s.share_dates then coalesce((
      select jsonb_agg(jsonb_build_object('start_on', p.start_on, 'end_on', p.end_on) order by p.start_on)
      from public.cycle_periods p where p.user_id = s.user_id
    ), '[]'::jsonb) else '[]'::jsonb end,
    'logs', case when s.share_symptoms then coalesce((
      select jsonb_agg(jsonb_build_object('day', l.day, 'pain', l.pain, 'symptoms', l.symptoms) order by l.day)
      from public.cycle_logs l
      where l.user_id = s.user_id and l.day > current_date - 120 and (l.pain is not null or cardinality(l.symptoms) > 0)
    ), '[]'::jsonb) else '[]'::jsonb end
  )
  from public.cycle_settings s
  where auth.uid() is not null
    and exists (select 1 from public.profiles me where me.id = auth.uid())
    and s.user_id <> auth.uid()
    and (s.share_dates or s.share_symptoms)
  limit 1;
$$;
revoke execute on function public.partner_cycle() from public, anon;
grant execute on function public.partner_cycle() to authenticated;

-- 내 기록 모두 지우기 (한 번에 다 지워지거나, 하나도 안 지워져요)
create or replace function public.clear_my_cycle()
returns void language plpgsql security invoker set search_path = public as $$
begin
  delete from public.cycle_logs where user_id = auth.uid();
  delete from public.cycle_periods where user_id = auth.uid();
  delete from public.cycle_settings where user_id = auth.uid();
end $$;
revoke execute on function public.clear_my_cycle() from public, anon;
grant execute on function public.clear_my_cycle() to authenticated;

-- ── 성별 (2026-12-24) ──
-- 가입할 때나 설정에서 골라요. 생리 달력에서 여자는 기록하는 화면, 남자는 상대의 달력을 보는 화면이 나와요.
-- 여러 번 실행해도 괜찮아요.
alter table public.profiles add column if not exists gender text check (gender in ('f', 'm'));

-- 가입할 때 고른 성별도 프로필에 담아요
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nickname, gender)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), split_part(new.email, '@', 1)),
    case when new.raw_user_meta_data ->> 'gender' in ('f', 'm') then new.raw_user_meta_data ->> 'gender' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
