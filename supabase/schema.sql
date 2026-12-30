-- 우리 교환일기 DB 스키마
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 하세요. 여러 번 실행해도 안전해요.
-- 함께 보는 기록의 읽기 권한은 맨 아래 "여러 커플이 쓸 수 있는 구조"에 모여 있어요. 끝까지 실행돼야 기록이 보여요.

-- 중간에 멈추면 아무것도 바뀌지 않게 한 번에 실행해요
begin;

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
select id, split_part(email, '@', 1) from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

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

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- 일기: 함께 보기 일기는 둘 다, 나만 보기·임시저장 일기는 쓴 사람만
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

-- 기도: 둘 다 읽고, 자기 것만 쓰기

-- 위시리스트: 둘이 함께 쓰는 목록 (고치기·다녀옴 체크·삭제 모두 둘 다)
drop policy if exists "wishes delete own" on public.wishes;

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
-- 보낸 사람은 같은 종류의 안 읽은 알림을 새것으로 바꾸고, 받은 사람은 읽음 표시만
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

-- ── 위시 개선 (2026-12-22): 동네·♥·가격대·별점·또 가고 싶어요·데이트/여행, 몰래 찜 ──
alter table public.wishes add column if not exists trip boolean not null default false;
alter table public.wishes add column if not exists area text;
alter table public.wishes add column if not exists liked_at timestamptz;
alter table public.wishes add column if not exists price smallint;
alter table public.wishes add column if not exists rating smallint;
alter table public.wishes add column if not exists again boolean not null default false;

alter table public.wishes drop constraint if exists wishes_area_len;
alter table public.wishes add constraint wishes_area_len check (area is null or char_length(area) <= 20);
alter table public.wishes drop constraint if exists wishes_price_range;
alter table public.wishes add constraint wishes_price_range check (price is null or price between 1 and 4);
alter table public.wishes drop constraint if exists wishes_rating_range;
alter table public.wishes add constraint wishes_rating_range check (rating is null or rating between 1 and 5);

-- 몰래 찜: 찜한 사람만 볼 수 있어요 (선물 주인은 읽을 수 없어요)
create table if not exists public.gift_reservations (
  wish_id uuid not null references public.wishes (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wish_id, user_id)
);
alter table public.gift_reservations enable row level security;

drop policy if exists "reservations own" on public.gift_reservations;
create policy "reservations own" on public.gift_reservations for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.wishes w
      where w.id = wish_id and w.kind = 'gift' and w.author_id <> auth.uid()
    )
  );
grant select, insert, update, delete on public.gift_reservations to authenticated;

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

-- ── 여러 커플이 쓸 수 있는 구조 (2026-12-24) ──
-- 사람마다 "공간"(couples) 하나에 속하고, 함께 보는 기록에는 어느 공간 것인지(couple_id)가 적혀요.
-- 권한(RLS)이 내 공간의 기록만 보여 줘서, 다른 커플의 기록은 앱 코드가 실수해도 나가지 않아요.
-- 지금 있는 기록은 지우거나 고치지 않고, 두 사람을 한 공간으로 묶어 표시만 더해요. 여러 번 실행해도 괜찮아요.
--
-- 규칙
--  · 가입하면 혼자 쓰는 공간이 생기고, 초대 코드로 연결하면 한 공간이 돼요. 혼자 쓴 기록도 따라와요.
--  · 한 번 둘이 된 공간은 그 두 사람 것이에요. 끊으면 둘 다 새 공간으로 나가고, 기록은 지우지 않고 숨겨요.
--    같은 두 사람이 다시 연결하면 숨겨 둔 기록이 돌아와요. 다른 사람과 연결하면 새 공간에서 시작해요.
--  · 나만 보기·임시저장 일기, 노트, 생리 달력은 사람을 따라가요.
-- 새 표를 만들 때: 함께 보는 표면 couple_id를 넣고, 아래 move_solo_rows()와 권한에도 더해 주세요.

-- ── 표 ──
create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- 둘이 된 때. 비어 있으면 아직 혼자 쓰는 공간이에요
  paired_at timestamptz,
  -- 연결을 끊은 때와 그때의 사귄 날 (다시 연결하면 되돌려요)
  ended_at timestamptz,
  together_since date,
  -- 함께 보는 기록이 지워지면 바뀌어요. 열려 있는 화면이 이걸 보고 새로 불러와요
  touched_at timestamptz not null default now()
);

-- 누가 어느 공간에 있었는지. 다시 연결할 때 예전 공간을 찾아요
create table if not exists public.couple_members (
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (couple_id, user_id)
);
create index if not exists couple_members_user_idx on public.couple_members (user_id);

create table if not exists public.couple_invites (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  code text not null unique,
  expires_at timestamptz not null
);

-- 코드를 마구 넣어 보는 걸 막으려고 틀린 횟수를 세요
create table if not exists public.couple_attempts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists couple_attempts_idx on public.couple_attempts (user_id, at);

-- 앱 전체 설정 한 줄. signup_limit는 가입할 수 있는 사람 수, null이면 누구나
create table if not exists public.app_config (
  id boolean primary key default true check (id),
  signup_limit int
);
insert into public.app_config (id, signup_limit) values (true, 2) on conflict (id) do nothing;

alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.couple_invites enable row level security;
alter table public.couple_attempts enable row level security;
alter table public.app_config enable row level security;
revoke all on public.couples, public.couple_members, public.couple_invites, public.couple_attempts, public.app_config from anon, authenticated;
grant select on public.couples to authenticated;

-- ── 지금 있는 사람들을 한 공간으로 ──
alter table public.profiles add column if not exists couple_id uuid references public.couples (id);

do $$
declare n int; c uuid;
begin
  select count(*) into n from public.profiles where couple_id is null;
  if n = 0 then return; end if;
  -- 누가 누구와 커플인지 알 수 없으면 아무것도 바꾸지 않고 멈춰요
  if n > 2 then raise exception '공간이 없는 사람이 %명이라 멈췄어요. 두 명까지만 자동으로 묶어요.', n; end if;
  insert into public.couples (paired_at) values (case when n = 2 then now() end) returning id into c;
  insert into public.couple_members (couple_id, user_id) select c, id from public.profiles where couple_id is null;
  update public.profiles set couple_id = c where couple_id is null;
end $$;

alter table public.profiles alter column couple_id set not null;
create index if not exists profiles_couple_idx on public.profiles (couple_id);

-- ── 나와 상대 ──
create or replace function public.my_couple_id()
returns uuid language sql stable security definer set search_path = public as $$
  select couple_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_partner(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select other <> auth.uid() and exists (
    select 1 from public.profiles where id = other and couple_id = public.my_couple_id()
  );
$$;
revoke execute on function public.my_couple_id(), public.is_partner(uuid) from public, anon;
grant execute on function public.my_couple_id(), public.is_partner(uuid) to authenticated;

-- ── 함께 보는 표마다 couple_id ──
-- 기본값이 "쓰는 사람의 공간"이라 앱이 따로 보내지 않아도 돼요
do $$
declare r record;
begin
  for r in select * from (values
    ('diaries', 'author_id'), ('prayers', 'author_id'), ('wishes', 'author_id'), ('plans', 'author_id'), ('feedback', 'author_id'),
    ('reactions', 'user_id'), ('mood_logs', 'user_id'), ('answers', 'user_id'), ('mood_pings', 'from_id'), ('notices', 'from_id')
  ) as v(tbl, owner_col) loop
    execute format('alter table public.%I add column if not exists couple_id uuid references public.couples (id) on delete cascade', r.tbl);
    execute format('update public.%I t set couple_id = p.couple_id from public.profiles p where p.id = t.%I and t.couple_id is null', r.tbl, r.owner_col);
    execute format('alter table public.%I alter column couple_id set default public.my_couple_id()', r.tbl);
    execute format('alter table public.%I alter column couple_id set not null', r.tbl);
  end loop;
end $$;

create index if not exists diaries_couple_idx on public.diaries (couple_id, created_at desc);
create index if not exists wishes_couple_idx on public.wishes (couple_id, kind, done, created_at desc);
create index if not exists plans_couple_idx on public.plans (couple_id, created_at desc);
create index if not exists feedback_couple_idx on public.feedback (couple_id, created_at desc);
create index if not exists reactions_couple_idx on public.reactions (couple_id, target_type, target_id);
create index if not exists mood_logs_couple_idx on public.mood_logs (couple_id, created_at desc);
create index if not exists mood_pings_couple_idx on public.mood_pings (couple_id, created_at desc);
create index if not exists notices_couple_idx on public.notices (couple_id);

-- "하루 한 개"는 공간마다예요. 새 사람과 연결한 뒤에도 같은 질문에 다시 답할 수 있게요
alter table public.prayers drop constraint if exists prayers_author_id_for_date_key;
create unique index if not exists prayers_once on public.prayers (couple_id, for_date, author_id);
alter table public.answers drop constraint if exists answers_question_date_user_id_key;
create unique index if not exists answers_once on public.answers (couple_id, question_date, user_id);

-- ── 권한 (RLS) ──
drop policy if exists "couples read own" on public.couples;
create policy "couples read own" on public.couples for select to authenticated using (id = (select public.my_couple_id()));

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or couple_id = (select public.my_couple_id()));

-- 내 프로필은 고칠 수 있지만 공간은 connect_couple()·leave_couple()로만 바뀌어요
create or replace function public.guard_couple_id()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.couple_id is distinct from old.couple_id and current_user in ('authenticated', 'anon') then
    raise exception 'couple_id cannot be changed directly';
  end if;
  return new;
end $$;
drop trigger if exists guard_couple_id on public.profiles;
create trigger guard_couple_id before update on public.profiles for each row execute function public.guard_couple_id();

-- 일기: 함께 보기 일기는 둘 다, 나만 보기·임시저장 일기는 쓴 사람만
drop policy if exists "diaries read" on public.diaries;
create policy "diaries read" on public.diaries for select to authenticated
  using (couple_id = (select public.my_couple_id()) and ((not is_private and not is_draft) or author_id = (select auth.uid())));
drop policy if exists "diaries insert own" on public.diaries;
create policy "diaries insert own" on public.diaries for insert to authenticated
  with check (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));
drop policy if exists "diaries update own" on public.diaries;
create policy "diaries update own" on public.diaries for update to authenticated
  using (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()))
  with check (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));

-- 댓글: 읽기·쓰기는 볼 수 있는 일기에만 (일기 권한을 그대로 따라가요)
drop policy if exists "comments update own" on public.comments;
create policy "comments update own" on public.comments for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()) and exists (select 1 from public.diaries d where d.id = diary_id));

drop policy if exists "prayers read" on public.prayers;
create policy "prayers read" on public.prayers for select to authenticated using (couple_id = (select public.my_couple_id()));
drop policy if exists "prayers insert own" on public.prayers;
create policy "prayers insert own" on public.prayers for insert to authenticated
  with check (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));
drop policy if exists "prayers update own" on public.prayers;
create policy "prayers update own" on public.prayers for update to authenticated
  using (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()))
  with check (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));

-- 위시와 일정: 같은 공간의 둘이 함께 고치고 지워요
drop policy if exists "wishes read" on public.wishes;
create policy "wishes read" on public.wishes for select to authenticated using (couple_id = (select public.my_couple_id()));
drop policy if exists "wishes insert own" on public.wishes;
create policy "wishes insert own" on public.wishes for insert to authenticated
  with check (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));
drop policy if exists "wishes update" on public.wishes;
create policy "wishes update" on public.wishes for update to authenticated
  using (couple_id = (select public.my_couple_id())) with check (couple_id = (select public.my_couple_id()));
drop policy if exists "wishes delete" on public.wishes;
create policy "wishes delete" on public.wishes for delete to authenticated using (couple_id = (select public.my_couple_id()));

drop policy if exists "plans read" on public.plans;
create policy "plans read" on public.plans for select to authenticated using (couple_id = (select public.my_couple_id()));
drop policy if exists "plans insert own" on public.plans;
create policy "plans insert own" on public.plans for insert to authenticated
  with check (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));
drop policy if exists "plans update" on public.plans;
create policy "plans update" on public.plans for update to authenticated
  using (couple_id = (select public.my_couple_id())) with check (couple_id = (select public.my_couple_id()));
drop policy if exists "plans delete" on public.plans;
create policy "plans delete" on public.plans for delete to authenticated using (couple_id = (select public.my_couple_id()));

drop policy if exists "reactions read" on public.reactions;
create policy "reactions read" on public.reactions for select to authenticated using (couple_id = (select public.my_couple_id()));
drop policy if exists "reactions own" on public.reactions;
create policy "reactions own" on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));

drop policy if exists "mood logs read" on public.mood_logs;
create policy "mood logs read" on public.mood_logs for select to authenticated using (couple_id = (select public.my_couple_id()));
drop policy if exists "mood logs insert own" on public.mood_logs;
create policy "mood logs insert own" on public.mood_logs for insert to authenticated
  with check (user_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));

drop policy if exists "feedback read" on public.feedback;
create policy "feedback read" on public.feedback for select to authenticated using (couple_id = (select public.my_couple_id()));
drop policy if exists "feedback insert own" on public.feedback;
create policy "feedback insert own" on public.feedback for insert to authenticated
  with check (author_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));
drop policy if exists "feedback update" on public.feedback;
create policy "feedback update" on public.feedback for update to authenticated
  using (couple_id = (select public.my_couple_id())) with check (couple_id = (select public.my_couple_id()));

-- 콕·반응과 알림은 내 상대에게만 보낼 수 있어요 (모르는 사람에게 알림을 보내지 못하게)
drop policy if exists "mood pings read" on public.mood_pings;
create policy "mood pings read" on public.mood_pings for select to authenticated using (couple_id = (select public.my_couple_id()));
drop policy if exists "mood pings insert own" on public.mood_pings;
create policy "mood pings insert own" on public.mood_pings for insert to authenticated
  with check (from_id = (select auth.uid()) and couple_id = (select public.my_couple_id()) and public.is_partner(to_id));

drop policy if exists "notices read own" on public.notices;
create policy "notices read own" on public.notices for select to authenticated
  using (couple_id = (select public.my_couple_id()) and (to_id = (select auth.uid()) or from_id = (select auth.uid())));
drop policy if exists "notices send" on public.notices;
create policy "notices send" on public.notices for insert to authenticated
  with check (from_id = (select auth.uid()) and couple_id = (select public.my_couple_id()) and public.is_partner(to_id));
drop policy if exists "notices update" on public.notices;
create policy "notices update" on public.notices for update to authenticated
  using (couple_id = (select public.my_couple_id()) and (to_id = (select auth.uid()) or from_id = (select auth.uid())))
  with check (couple_id = (select public.my_couple_id()) and (to_id = (select auth.uid()) or (from_id = (select auth.uid()) and public.is_partner(to_id))));

-- 오늘의 질문: 내가 답해야 상대 답이 보여요
create or replace function public.has_answered(d date)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.answers where question_date = d and user_id = auth.uid() and couple_id = public.my_couple_id());
$$;
create or replace function public.answered_users(d date)
returns setof uuid language sql security definer set search_path = public stable as $$
  select user_id from public.answers where question_date = d and couple_id = public.my_couple_id();
$$;
drop policy if exists "answers read" on public.answers;
create policy "answers read" on public.answers for select to authenticated
  using (couple_id = (select public.my_couple_id()) and (user_id = (select auth.uid()) or public.has_answered(question_date)));
drop policy if exists "answers insert own" on public.answers;
create policy "answers insert own" on public.answers for insert to authenticated
  with check (user_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));
drop policy if exists "answers update own" on public.answers;
create policy "answers update own" on public.answers for update to authenticated
  using (user_id = (select auth.uid()) and couple_id = (select public.my_couple_id()))
  with check (user_id = (select auth.uid()) and couple_id = (select public.my_couple_id()));

-- 사진: 내가 올린 사진, 그리고 지금 상대가 올렸고 함께 보는 일기·위시·의견에 붙은 사진만
-- (남의 사진 경로를 내 일기에 적어 넣어도 안 보여요)
drop policy if exists "photos read" on storage.objects;
create policy "photos read" on storage.objects for select to authenticated
  using (
    bucket_id = 'photos' and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (
        exists (
          select 1 from public.profiles p
          where p.id::text = (storage.foldername(objects.name))[1] and p.couple_id = (select public.my_couple_id())
        )
        and (
          exists (select 1 from public.diaries d where not d.is_private and not d.is_draft and replace(objects.name, '/thumb/', '/') = any (d.photos))
          or exists (select 1 from public.wishes w where replace(objects.name, '/thumb/', '/') = any (w.photos))
          or exists (select 1 from public.feedback f where replace(objects.name, '/thumb/', '/') = any (f.photos))
        )
      )
    )
  );

-- ── 이미 있던 함수도 내 공간만 ──
create or replace function public.set_together_since(d date)
returns void language sql security definer set search_path = public as $$
  update public.profiles set together_since = d where couple_id = public.my_couple_id();
$$;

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
  where public.is_partner(s.user_id)
    and (s.share_dates or s.share_symptoms)
  limit 1;
$$;

-- ── 가입 ──
create or replace function public.check_allowed_email()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int;
begin
  -- 동시에 가입해도 정한 수를 넘지 않게 한 명씩 세요
  perform pg_advisory_xact_lock(hashtext('signup'));
  select signup_limit into lim from public.app_config;
  if lim is not null and (select count(*) from auth.users) >= lim then
    raise exception 'signup closed';
  end if;
  return new;
end;
$$;

-- 가입하면 혼자 쓰는 공간과 프로필이 생겨요
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  if exists (select 1 from public.profiles where id = new.id) then return new; end if;
  insert into public.couples default values returning id into c;
  insert into public.profiles (id, nickname, gender, couple_id)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), split_part(new.email, '@', 1)),
    case when new.raw_user_meta_data ->> 'gender' in ('f', 'm') then new.raw_user_meta_data ->> 'gender' end,
    c
  );
  insert into public.couple_members (couple_id, user_id) values (c, new.id);
  return new;
end;
$$;

-- ── 초대 코드 ──
-- 내 코드. 7일 동안 쓸 수 있고, 지났거나 renew면 새로 만들어요. 이미 상대가 있으면 null
create or replace function public.my_invite_code(renew boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  abc constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; -- 헷갈리는 I L O U는 빼요
  result text;
  b bytea;
begin
  perform 1 from public.profiles where id = me for update;
  if not found or exists (select 1 from public.profiles where couple_id = public.my_couple_id() and id <> me) then return null; end if;
  if not renew then
    select code into result from public.couple_invites where user_id = me and expires_at > now() + interval '1 day';
    if found then return result; end if;
  end if;
  -- uuid의 뒤쪽 6바이트와 앞쪽 2바이트는 모두 무작위예요. 한 글자에 5비트씩, 모두 40비트
  b := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  result := '';
  for i in 0..7 loop
    result := result || substr(abc, (get_byte(b, case when i < 2 then i else i + 8 end) & 31) + 1, 1);
  end loop;
  insert into public.couple_invites (user_id, code, expires_at) values (me, result, now() + interval '7 days')
  on conflict (user_id) do update set code = excluded.code, expires_at = excluded.expires_at;
  return result;
end $$;

-- 한 사람이 쓴 것을 다른 공간으로 옮겨요. only_private면 나만 보기·임시저장 일기만
create or replace function public.move_solo_rows(who uuid, src uuid, dst uuid, only_private boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if src = dst then return; end if;
  update public.diaries set couple_id = dst where couple_id = src and author_id = who and (not only_private or is_private or is_draft);
  if only_private then return; end if;
  update public.wishes set couple_id = dst where couple_id = src and author_id = who;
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

-- 상대의 코드로 연결해요.
-- 결과: ok / invalid(없거나 지난 코드) / self(내 코드) / already(이미 상대가 있음) / taken(코드 주인에게 상대가 생김) / limit(너무 많이 틀림)
create or replace function public.connect_couple(invite text)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  clean text := translate(regexp_replace(upper(coalesce(invite, '')), '[^0-9A-Z]', '', 'g'), 'OIL', '011');
  host uuid;
  my_space uuid; host_space uuid; target uuid;
  my_paired timestamptz; host_paired timestamptz;
  since date;
begin
  if me is null then return 'invalid'; end if;
  if (select count(*) from public.couple_attempts where user_id = me and at > now() - interval '1 hour') >= 10 then return 'limit'; end if;

  select user_id into host from public.couple_invites where code = clean and expires_at > now();
  if host is null then
    delete from public.couple_attempts where user_id = me and at < now() - interval '1 day';
    insert into public.couple_attempts (user_id) values (me);
    return 'invalid';
  end if;
  if host = me then return 'self'; end if;

  -- 둘을 늘 같은 순서로 잠가요. 서로의 코드를 동시에 넣거나 두 사람이 같은 코드를 넣어도 한 번만 연결돼요
  perform 1 from public.profiles where id in (me, host) order by id for update;
  select couple_id into my_space from public.profiles where id = me;
  select couple_id into host_space from public.profiles where id = host;
  if my_space is null or host_space is null then return 'invalid'; end if;
  if my_space = host_space then return 'ok'; end if;
  if exists (select 1 from public.profiles where couple_id = my_space and id <> me) then return 'already'; end if;
  if exists (select 1 from public.profiles where couple_id = host_space and id <> host) then return 'taken'; end if;

  select paired_at into my_paired from public.couples where id = my_space;
  select paired_at into host_paired from public.couples where id = host_space;

  -- 예전에 둘이 쓰던 공간이 있으면 그곳으로 돌아가요
  select c.id into target from public.couples c
  where c.paired_at is not null
    and exists (select 1 from public.couple_members m where m.couple_id = c.id and m.user_id = me)
    and exists (select 1 from public.couple_members m where m.couple_id = c.id and m.user_id = host)
  order by c.paired_at desc limit 1;

  if target is not null then
    select together_since into since from public.couples where id = target;
  elsif host_paired is null then
    target := host_space;
  elsif my_paired is null then
    target := my_space;
  else
    insert into public.couples default values returning id into target;
  end if;
  since := coalesce(since, (select together_since from public.profiles where id = host), (select together_since from public.profiles where id = me));

  -- 다른 사람과 둘이 쓰던 공간의 함께 보는 기록은 새 상대에게 보이지 않게 두고 와요
  perform public.move_solo_rows(me, my_space, target, my_paired is not null);
  perform public.move_solo_rows(host, host_space, target, host_paired is not null);

  update public.couples set paired_at = coalesce(paired_at, now()), ended_at = null, touched_at = now() where id = target;
  insert into public.couple_members (couple_id, user_id) values (target, me), (target, host) on conflict do nothing;
  update public.profiles set couple_id = target, together_since = since where id in (me, host);
  delete from public.couple_invites where user_id in (me, host);
  delete from public.couple_attempts where user_id = me;
  return 'ok';
end $$;

-- 연결 끊기. 둘 다 새 공간으로 나가고, 함께 쓴 기록은 지우지 않고 숨겨 둬요. 상대가 없으면 none
create or replace function public.leave_couple()
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); other uuid; old_space uuid; new_space uuid; who uuid;
begin
  select p.id into other from public.profiles p where p.couple_id = public.my_couple_id() and p.id <> me;
  if other is null then return 'none'; end if;
  perform 1 from public.profiles where id in (me, other) order by id for update;
  select a.couple_id into old_space from public.profiles a join public.profiles b on b.couple_id = a.couple_id where a.id = me and b.id = other;
  if old_space is null then return 'none'; end if;

  update public.couples set ended_at = now(), touched_at = now(),
    together_since = (select together_since from public.profiles where id = me) where id = old_space;
  foreach who in array array[me, other] loop
    insert into public.couples default values returning id into new_space;
    insert into public.couple_members (couple_id, user_id) values (new_space, who);
    perform public.move_solo_rows(who, old_space, new_space, true);
    -- 예전 상대에게 남긴 마음이 새 상대에게 보이지 않게 지금 마음은 비워요 (지난 마음 기록은 남아요)
    update public.profiles set couple_id = new_space, together_since = null, mood_emoji = null, mood_text = null, mood_need = null,
      mood_energy = null, mood_love = null, mood_updated_at = null where id = who;
  end loop;
  return 'ok';
end $$;

revoke execute on function public.move_solo_rows(uuid, uuid, uuid, boolean) from public, anon, authenticated;
revoke execute on function public.my_invite_code(boolean), public.connect_couple(text), public.leave_couple() from public, anon;
grant execute on function public.my_invite_code(boolean), public.connect_couple(text), public.leave_couple() to authenticated;

-- ── 탈퇴 ──
-- 계정을 지우면 그 사람이 쓴 것은 모두 같이 지워져요 (on delete cascade). 남는 뒷정리만 여기서 해요.
create or replace function public.clean_up_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- 상대가 담은 위시에 붙인 내 사진 (파일이 지워지니 자리도 비워요)
  update public.wishes set photos = array(select p from unnest(photos) with ordinality as u(p, i) where p not like old.id::text || '/%' order by i)
  where author_id <> old.id and exists (select 1 from unnest(photos) as p where p like old.id::text || '/%');
  -- 받은 하트와 아무도 남지 않은 공간
  delete from public.reactions r where r.user_id <> old.id
    and (exists (select 1 from public.diaries d where d.id = r.target_id and d.author_id = old.id)
      or exists (select 1 from public.prayers y where y.id = r.target_id and y.author_id = old.id));
  return old;
end $$;
drop trigger if exists clean_up_profile on public.profiles;
create trigger clean_up_profile before delete on public.profiles for each row execute function public.clean_up_profile();

create or replace function public.clean_up_couples()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.couples c
  where not exists (select 1 from public.couple_members m where m.couple_id = c.id and m.user_id <> old.id)
    and not exists (select 1 from public.profiles p where p.couple_id = c.id);
  return null;
end $$;
drop trigger if exists clean_up_couples on public.profiles;
create trigger clean_up_couples after delete on public.profiles for each row execute function public.clean_up_couples();

-- ── 지웠을 때 화면 새로 불러오기 ──
-- 실시간의 "삭제" 신호는 권한과 상관없이 모든 사람에게 가서, 커플이 늘면 남이 지울 때마다 내 화면이 새로고침돼요.
-- 그래서 앱은 삭제 신호를 듣지 않고, 우리 공간의 touched_at이 바뀌는 것만 들어요.
create or replace function public.touch_couples()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.couples set touched_at = now() where id in (select couple_id from gone);
  return null;
end $$;
create or replace function public.touch_couples_diary()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- 나만 보기·임시저장 일기를 지운 건 상대에게 티 나지 않게 해요
  update public.couples set touched_at = now() where id in (select couple_id from gone where not is_private and not is_draft);
  return null;
end $$;
create or replace function public.touch_couples_comment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.couples set touched_at = now()
  where id in (select d.couple_id from gone g join public.diaries d on d.id = g.diary_id where not d.is_private and not d.is_draft);
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['prayers', 'answers', 'reactions', 'wishes', 'mood_pings', 'feedback', 'plans', 'diaries', 'comments'] loop
    execute format('drop trigger if exists touch_couples on public.%I', t);
    execute format('create trigger touch_couples after delete on public.%I referencing old table as gone for each statement execute function public.%I()', t,
      case t when 'diaries' then 'touch_couples_diary' when 'comments' then 'touch_couples_comment' else 'touch_couples' end);
  end loop;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'couples') then
    alter publication supabase_realtime add table public.couples;
  end if;
end $$;

-- 예약 알림과 탈퇴 때 서버가 읽어요
grant select on public.profiles, public.prayers, public.push_subscriptions to service_role;
grant delete on public.push_subscriptions to service_role;

-- ── 다른 커플에게 열 준비 (2026-12-25) ──
-- 운영자, 동의 기록, 의견을 운영자에게 보내기. 지금 있는 기록은 지우거나 고치지 않아요. 여러 번 실행해도 괜찮아요.
-- 실행한 뒤 운영자를 한 번 정해 주세요 (이메일은 저장소에 적지 마세요):
--   insert into public.operators (user_id) select id from auth.users where email = '운영자 이메일' on conflict do nothing;
-- ── 운영자 ──
create table if not exists public.operators (
  user_id uuid primary key references public.profiles (id) on delete cascade
);
alter table public.operators enable row level security;
revoke all on public.operators from anon, authenticated;
grant select on public.operators to service_role;

create or replace function public.is_operator()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.operators where user_id = auth.uid());
$$;
revoke execute on function public.is_operator() from public, anon;
grant execute on function public.is_operator() to authenticated;

-- 앱 설정: 메일을 보낼 수 있는지, 처리방침에 적을 책임자와 메일 회사
alter table public.app_config add column if not exists email_ready boolean not null default false;
alter table public.app_config add column if not exists contact_name text check (char_length(contact_name) <= 50);
alter table public.app_config add column if not exists contact_email text check (char_length(contact_email) <= 200);
alter table public.app_config add column if not exists mail_company text check (char_length(mail_company) <= 50);

-- 로그인 전 화면과 처리방침이 읽는 것. 가입한 사람 수는 알려 주지 않아요
create or replace function public.public_info()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open', c.signup_limit is null or (select count(*) from auth.users) < c.signup_limit,
    'email_ready', c.email_ready, 'contact_name', c.contact_name, 'contact_email', c.contact_email, 'mail_company', c.mail_company)
  from public.app_config c;
$$;
revoke execute on function public.public_info() from public;
grant execute on function public.public_info() to anon, authenticated;

create or replace function public.operator_info()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'users', (select count(*) from auth.users),
    'couples', (select count(*) from (select 1 from public.profiles group by couple_id having count(*) = 2) x),
    'signup_limit', c.signup_limit, 'email_ready', c.email_ready,
    'contact_name', c.contact_name, 'contact_email', c.contact_email, 'mail_company', c.mail_company)
  from public.app_config c where public.is_operator();
$$;

-- 보낸 것만 바꿔요
create or replace function public.save_app_config(patch jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_operator() then raise exception 'operator only'; end if;
  if (patch ->> 'signup_limit')::int < 0 then raise exception 'bad limit'; end if;
  update public.app_config set
    signup_limit = case when patch ? 'signup_limit' then (patch ->> 'signup_limit')::int else signup_limit end,
    email_ready = case when patch ? 'email_ready' then coalesce((patch ->> 'email_ready')::boolean, false) else email_ready end,
    contact_name = case when patch ? 'contact_name' then nullif(trim(patch ->> 'contact_name'), '') else contact_name end,
    contact_email = case when patch ? 'contact_email' then nullif(trim(patch ->> 'contact_email'), '') else contact_email end,
    mail_company = case when patch ? 'mail_company' then nullif(trim(patch ->> 'mail_company'), '') else mail_company end
  where id;
end $$;

-- ── 동의 기록 ──
-- 무엇에(kind), 어느 내용에(version), 언제 동의하고 거뒀는지. 시각은 DB가 적어서 앱에서 바꿀 수 없어요
create table if not exists public.consents (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('age14', 'service', 'sensitive', 'cycle')),
  version text not null check (char_length(version) <= 20),
  agreed_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  primary key (user_id, kind, version)
);
alter table public.consents enable row level security;
drop policy if exists "consents read own" on public.consents;
create policy "consents read own" on public.consents for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.consents from anon, authenticated;
grant select on public.consents to authenticated;

create or replace function public.agree_cycle(ver text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login first'; end if;
  insert into public.consents (user_id, kind, version) values (auth.uid(), 'cycle', ver)
  on conflict (user_id, kind, version) do update set agreed_at = now(), withdrawn_at = null
    where consents.withdrawn_at is not null;
end $$;

-- 생리 기록을 모두 지우면 동의도 거둬요
create or replace function public.clear_my_cycle()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.cycle_logs where user_id = auth.uid();
  delete from public.cycle_periods where user_id = auth.uid();
  delete from public.cycle_settings where user_id = auth.uid();
  update public.consents set withdrawn_at = now() where user_id = auth.uid() and kind = 'cycle' and withdrawn_at is null;
end $$;

-- 가입하면 혼자 쓰는 공간과 프로필이 생기고, 가입 화면에서 한 동의를 적어요
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare c uuid; ver text := left(new.raw_user_meta_data ->> 'consent', 20);
begin
  if exists (select 1 from public.profiles where id = new.id) then return new; end if;
  insert into public.couples default values returning id into c;
  insert into public.profiles (id, nickname, gender, couple_id)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), split_part(new.email, '@', 1)),
    case when new.raw_user_meta_data ->> 'gender' in ('f', 'm') then new.raw_user_meta_data ->> 'gender' end,
    c
  );
  insert into public.couple_members (couple_id, user_id) values (c, new.id);
  if ver <> '' then
    insert into public.consents (user_id, kind, version) select new.id, k, ver from unnest(array['age14', 'service', 'sensitive']) as k;
  end if;
  return new;
end;
$$;

-- ── 의견은 쓴 사람과 운영자만 ──
drop policy if exists "feedback read" on public.feedback;
create policy "feedback read" on public.feedback for select to authenticated
  using (author_id = (select auth.uid()) or (select public.is_operator()));
drop policy if exists "feedback update" on public.feedback;
create policy "feedback update" on public.feedback for update to authenticated
  using ((select public.is_operator())) with check ((select public.is_operator()));

-- 운영자 의견함: 다른 커플의 프로필은 못 보니 이름만 같이 돌려줘요
create or replace function public.operator_feedback()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select f.id, f.kind, f.content, f.photos, f.status, f.reply, f.created_at, p.nickname as name
    from public.feedback f join public.profiles p on p.id = f.author_id
    where public.is_operator()
    order by (f.status = 'done'), f.created_at desc limit 300
  ) x;
$$;

revoke execute on function public.operator_info(), public.save_app_config(jsonb), public.agree_cycle(text), public.clear_my_cycle(), public.operator_feedback() from public, anon;
grant execute on function public.operator_info(), public.save_app_config(jsonb), public.agree_cycle(text), public.clear_my_cycle(), public.operator_feedback() to authenticated;

-- 앱 안 알림: 같은 종류의 안 읽은 알림이 있으면 새것으로 바꿔요
create or replace function public.put_feedback_notice(receiver uuid, sender uuid, head text, msg text, link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.notices set title = left(head, 200), body = left(msg, 300), url = link, from_id = sender, created_at = now()
  where id = (select id from public.notices where to_id = receiver and tag = 'feedback' and url = link and read_at is null limit 1);
  if found then return; end if;
  insert into public.notices (to_id, from_id, couple_id, title, body, url, tag)
  select receiver, sender, couple_id, left(head, 200), left(msg, 300), link, 'feedback' from public.profiles where id = receiver;
end $$;
revoke execute on function public.put_feedback_notice(uuid, uuid, text, text, text) from public, anon, authenticated;

create or replace function public.feedback_arrived()
returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid; who text;
begin
  -- 한 사람이 하루에 너무 많이 보내지 못하게 막아요
  if (select count(*) from public.feedback where author_id = new.author_id and created_at > now() - interval '1 day') > 20 then
    raise exception 'too much feedback';
  end if;
  select coalesce(nickname, '이름 없음') into who from public.profiles where id = new.author_id;
  for o in select user_id from public.operators where user_id <> new.author_id loop
    perform public.put_feedback_notice(o, new.author_id, '💌 ' || who || '님의 의견', left(new.content, 80), '/operator');
  end loop;
  return null;
end $$;
drop trigger if exists feedback_arrived on public.feedback;
create trigger feedback_arrived after insert on public.feedback for each row execute function public.feedback_arrived();

create or replace function public.feedback_done()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.author_id <> auth.uid() then
    perform public.put_feedback_notice(new.author_id, auth.uid(), '✅ 보낸 의견이 반영됐어요', coalesce(new.reply, left(new.content, 80)), '/feedback');
  end if;
  return null;
end $$;
drop trigger if exists feedback_done on public.feedback;
create trigger feedback_done after update on public.feedback for each row
  when (new.status = 'done' and old.status is distinct from 'done') execute function public.feedback_done();

-- 사진: 내가 올린 사진, 지금 상대가 올렸고 함께 보는 일기·위시에 붙은 사진, 그리고 운영자는 의견에 붙은 사진
-- (남의 사진 경로를 내 일기나 의견에 적어 넣어도 안 보여요)
drop policy if exists "photos read" on storage.objects;
create policy "photos read" on storage.objects for select to authenticated
  using (
    bucket_id = 'photos' and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (
        exists (
          select 1 from public.profiles p
          where p.id::text = (storage.foldername(objects.name))[1] and p.couple_id = (select public.my_couple_id())
        )
        and (
          exists (select 1 from public.diaries d where not d.is_private and not d.is_draft and replace(objects.name, '/thumb/', '/') = any (d.photos))
          or exists (select 1 from public.wishes w where replace(objects.name, '/thumb/', '/') = any (w.photos))
        )
      )
      or (
        (select public.is_operator())
        and exists (
          select 1 from public.feedback f
          where f.author_id::text = (storage.foldername(objects.name))[1] and replace(objects.name, '/thumb/', '/') = any (f.photos)
        )
      )
    )
  );
commit;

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

-- ── 생일 (2026-12-25) ──
-- 설정에서 각자 넣어요. 태어난 해는 받지 않고 월-일만 저장해요. 나와 연결된 상대만 볼 수 있어요 (profiles 권한 그대로).
-- 새 칸만 만들고, 지금 있는 기록은 건드리지 않아요. 여러 번 실행해도 괜찮아요.
alter table public.profiles add column if not exists birthday text
  check (birthday ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');

-- ── 생일에 태어난 해 (2026-12-25) ──
-- 'MM-DD'만 받던 생일 칸이 'YYYY-MM-DD'도 받게 해요. 해는 안 넣어도 돼요.
-- 지금 있는 기록은 건드리지 않아요. 여러 번 실행해도 괜찮아요.
alter table public.profiles drop constraint if exists profiles_birthday_check;
alter table public.profiles add constraint profiles_birthday_check
  check (birthday ~ '^((19|20)[0-9]{2}-)?(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');

-- ── 콕·반응 횟수를 한 번에 세기 (2026-12-25) ──
-- 홈을 열 때 DB에 여섯 번 묻던 것을 한 번으로 줄여요. 볼 수 있는 줄은 mood_pings 권한 그대로예요.
-- 함수만 새로 만들고, 지금 있는 기록은 건드리지 않아요. 여러 번 실행해도 괜찮아요.
create or replace function public.ping_counts(since timestamptz)
returns table (from_id uuid, kind text, value text, n bigint)
language sql stable security invoker set search_path = public as $$
  select p.from_id, p.kind, p.value, count(*)
  from public.mood_pings p
  where p.couple_id = (select public.my_couple_id()) and p.created_at >= since
  group by p.from_id, p.kind, p.value;
$$;
revoke execute on function public.ping_counts(timestamptz) from public, anon;
grant execute on function public.ping_counts(timestamptz) to authenticated;

-- ── 나에 대해 적는 노트 (2026-12-27) ──
-- 노트의 "나" 칸이에요. 처음에는 쓴 사람만 보고, "알려주기"를 누른 것만 그때의 상대에게 보여요.
-- 누구에게 알려줬는지(shared_with)를 남겨서, 연결을 끊으면 안 보이고 다른 사람과 새로 연결해도 보이지 않아요.
-- 표와 함수만 새로 만들고, 지금 있는 노트(partner_notes)는 건드리지 않아요. 여러 번 실행해도 괜찮아요.
-- 주의: 이 표는 실시간(supabase_realtime)에 넣지 마세요. 실시간의 "삭제" 신호는 읽기 권한과 상관없이 상대에게도 가요.
create table if not exists public.self_notes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  shared_with uuid references public.profiles (id) on delete set null,
  shared_at timestamptz,
  -- 상대가 "알겠어"를 누른 때
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists self_notes_author_idx on public.self_notes (author_id, created_at desc);
create index if not exists self_notes_shared_idx on public.self_notes (shared_with) where shared_with is not null;

alter table public.self_notes enable row level security;
drop policy if exists "self notes read" on public.self_notes;
create policy "self notes read" on public.self_notes for select to authenticated
  using (author_id = (select auth.uid()) or (shared_with = (select auth.uid()) and public.is_partner(author_id)));
drop policy if exists "self notes insert own" on public.self_notes;
create policy "self notes insert own" on public.self_notes for insert to authenticated with check (author_id = (select auth.uid()));
drop policy if exists "self notes update own" on public.self_notes;
create policy "self notes update own" on public.self_notes for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
drop policy if exists "self notes delete own" on public.self_notes;
create policy "self notes delete own" on public.self_notes for delete to authenticated using (author_id = (select auth.uid()));

-- 앱은 글만 직접 쓰고 고쳐요. 알려주기와 "알겠어"는 아래 함수로만 바뀌어요
revoke all on public.self_notes from anon, authenticated;
grant select, delete on public.self_notes to authenticated;
grant insert (id, content) on public.self_notes to authenticated;
grant update (content, updated_at) on public.self_notes to authenticated;

-- 글을 고치면 상대가 "알겠어"를 누른 건 예전 글이라 다시 물어봐요
create or replace function public.self_note_edited()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.content is distinct from old.content then new.seen_at := null; end if;
  return new;
end $$;
drop trigger if exists self_note_edited on public.self_notes;
create trigger self_note_edited before update on public.self_notes for each row execute function public.self_note_edited();

-- 지금 상대에게 알려줘요. 화면에서 본 글(base)과 다르면 아무것도 안 해요. 새로 알려줬을 때만 true
create or replace function public.share_self_note(note_id uuid, base timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
declare other uuid;
begin
  select id into other from public.profiles where couple_id = public.my_couple_id() and id <> auth.uid() limit 1;
  if other is null then return false; end if;
  update public.self_notes set shared_with = other, shared_at = now(), seen_at = null
  where id = note_id and author_id = auth.uid() and updated_at = base and shared_with is distinct from other;
  return found;
end $$;

-- 다시 나만 보기로 돌려요
create or replace function public.unshare_self_note(note_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.self_notes set shared_with = null, shared_at = null, seen_at = null
  where id = note_id and author_id = auth.uid();
  return found;
end $$;

-- 상대가 알려준 글에 "알겠어". 그 사이 글이 바뀌었거나 나만 보기로 돌렸으면 false
create or replace function public.ack_self_note(note_id uuid, base timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.self_notes set seen_at = coalesce(seen_at, now())
  where id = note_id and shared_with = auth.uid() and public.is_partner(author_id) and updated_at = base;
  return found;
end $$;

revoke execute on function public.share_self_note(uuid, timestamptz), public.unshare_self_note(uuid), public.ack_self_note(uuid, timestamptz) from public, anon;
grant execute on function public.share_self_note(uuid, timestamptz), public.unshare_self_note(uuid), public.ack_self_note(uuid, timestamptz) to authenticated;

-- ── 나를 적는 노트를 더 자유롭게 (2026-12-27) ──
-- 제목, 그림, 종이 색, 직접 이름 붙이는 묶음, 고정을 더하고 글을 5000자까지 적을 수 있게 해요.
-- 칸만 더하고, 지금 있는 글과 알려준 상태는 그대로예요. 여러 번 실행해도 괜찮아요.
alter table public.self_notes
  add column if not exists title text check (char_length(title) between 1 and 60),
  add column if not exists emoji text check (char_length(emoji) between 1 and 16),
  add column if not exists color text check (color in ('rose', 'butter', 'mint', 'sky', 'lilac')),
  add column if not exists topic text check (char_length(topic) between 1 and 12),
  add column if not exists pinned boolean not null default false;

-- 제목만 있어도 담을 수 있어요
alter table public.self_notes drop constraint if exists self_notes_content_check;
alter table public.self_notes add constraint self_notes_content_check
  check (char_length(content) <= 5000 and (content <> '' or title is not null));

-- 알려주기와 "알겠어"는 여전히 함수로만 바뀌어요
grant insert (title, emoji, color, topic) on public.self_notes to authenticated;
grant update (title, emoji, color, topic, pinned) on public.self_notes to authenticated;

-- 제목이나 글을 고치면 "알겠어"를 다시 받아요 (그림, 색, 묶음만 바꾸면 그대로)
create or replace function public.self_note_edited()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.content is distinct from old.content or new.title is distinct from old.title then new.seen_at := null; end if;
  return new;
end $$;

-- ── 같은 분류를 둘이 같이 채우는 노트 (2026-12-27) ──
-- 나에 대해 적은 글(self_notes)도 원래 노트처럼 분류와 순서를 가져요. 이미 적은 글은 보여준 상태 그대로 "속마음"(heart)에 들어가요.
-- 지금 있는 글은 지우거나 고치지 않아요. 여러 번 실행해도 괜찮아요.
alter table public.self_notes add column if not exists kind text not null default 'heart'
  check (kind in ('like', 'dislike', 'info', 'heart'));

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'self_notes' and column_name = 'sort'
  ) then
    alter table public.self_notes add column sort double precision;
    -- 지금 보이는 순서 그대로 (새것이 위)
    update public.self_notes set sort = extract(epoch from created_at) where sort is null;
    alter table public.self_notes alter column sort set default extract(epoch from clock_timestamp());
    alter table public.self_notes alter column sort set not null;
  end if;
end $$;
grant insert (kind, sort) on public.self_notes to authenticated;
grant update (kind, sort) on public.self_notes to authenticated;

-- 상대에 대한 노트에도 "속마음" 분류
alter table public.partner_notes drop constraint if exists partner_notes_kind_check;
alter table public.partner_notes add constraint partner_notes_kind_check
  check (kind in ('like', 'dislike', 'info', 'heart', 'moment', 'idea', 'promise', 'letter') or kind ~ '^c_[a-z0-9]{8,20}$');

-- 받은 순서대로 한 번에 저장해요. 권한(RLS)은 부른 사람 그대로라 내 글만 바뀌어요.
create or replace function public.reorder_self_notes(ids uuid[])
returns void language sql security invoker set search_path = public as $$
  with top as (select max(sort) as s from public.self_notes where id = any (ids) and author_id = auth.uid())
  update public.self_notes n
  set sort = top.s - (o.ord - 1) * 0.001
  from unnest(ids) with ordinality as o(id, ord), top
  where n.id = o.id and n.author_id = auth.uid();
$$;

-- 내 글 여러 개를 지금 상대에게 보여줘요. 새로 보여준 개수를 돌려줘요
create or replace function public.share_self_notes(ids uuid[])
returns int language plpgsql security definer set search_path = public as $$
declare other uuid; n int;
begin
  select id into other from public.profiles where couple_id = public.my_couple_id() and id <> auth.uid() limit 1;
  if other is null then return 0; end if;
  update public.self_notes set shared_with = other, shared_at = now(), seen_at = null
  where id = any (ids) and author_id = auth.uid() and shared_with is distinct from other;
  get diagnostics n = row_count;
  return n;
end $$;

-- 상대가 보여준 것을 봤다고 표시해요 (새로 온 점을 지워요). 속마음은 "알겠어"를 눌러야 해서 빼요
create or replace function public.see_self_notes(ids uuid[])
returns void language sql security definer set search_path = public as $$
  update public.self_notes set seen_at = now()
  where id = any (ids) and shared_with = auth.uid() and public.is_partner(author_id) and kind <> 'heart' and seen_at is null;
$$;

-- 글이나 분류가 바뀌면 "알겠어"와 본 표시를 풀어요 (속마음으로 옮긴 글이 이미 "알겠어"로 보이지 않게)
create or replace function public.self_note_edited()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.content is distinct from old.content or new.title is distinct from old.title or new.kind is distinct from old.kind then
    new.seen_at := null;
  end if;
  return new;
end $$;

revoke execute on function public.reorder_self_notes(uuid[]), public.share_self_notes(uuid[]), public.see_self_notes(uuid[]) from public, anon;
grant execute on function public.reorder_self_notes(uuid[]), public.share_self_notes(uuid[]), public.see_self_notes(uuid[]) to authenticated;

-- ── 상대방 노트를 골라 보여주고 답 받기 (2026-12-28) ──
-- 지금 있는 노트는 모두 나만 보기 그대로예요. 여러 번 실행해도 괜찮아요.
-- 상대에게는 표를 직접 열어 주지 않고, 보여준 노트의 글만 received_notes 함수로 돌려줘요 (고정, 순서, 직접 만든 분류는 안 보여요).
alter table public.partner_notes add column if not exists shown_to uuid references public.profiles (id) on delete set null;
alter table public.partner_notes add column if not exists shown_at timestamptz;
create index if not exists partner_notes_shown_idx on public.partner_notes (shown_to) where shown_to is not null;

-- 답은 답한 사람의 것이라 따로 둬요 (답한 사람이 계정을 지우면 같이 지워져요). 이 표도 실시간에 넣지 마세요.
create table if not exists public.note_answers (
  note_id uuid not null references public.partner_notes (id) on delete cascade,
  answerer_id uuid not null references public.profiles (id) on delete cascade,
  answer text not null check (answer in ('yes', 'no')),
  memo text check (char_length(memo) between 1 and 200),
  updated_at timestamptz not null default now(),
  primary key (note_id, answerer_id)
);
create index if not exists note_answers_answerer_idx on public.note_answers (answerer_id);
alter table public.note_answers enable row level security;
-- 노트를 쓴 사람은 지금 상대의 답을 읽기만 해요. 답은 answer_note 함수로만 적어요.
drop policy if exists "note answers read" on public.note_answers;
create policy "note answers read" on public.note_answers for select to authenticated
  using (public.is_partner(answerer_id) and exists (
    select 1 from public.partner_notes n where n.id = note_id and n.author_id = auth.uid() and n.shown_to = answerer_id
  ));
revoke all on public.note_answers from anon, authenticated;
grant select on public.note_answers to authenticated;

-- 글이나 분류가 바뀌면 예전 글에 한 답이라 지워요
create or replace function public.partner_note_edited()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.content is distinct from old.content or new.label is distinct from old.label or new.kind is distinct from old.kind then
    delete from public.note_answers where note_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists partner_note_edited on public.partner_notes;
create trigger partner_note_edited after update on public.partner_notes for each row execute function public.partner_note_edited();

-- 지금 상대가 나에게 보여준 노트와 내가 한 답. 순간, 해주고 싶은 것, 다짐, 하고 싶은 말은 늘 쓴 사람만 봐요. 직접 만든 분류는 상대만 아는 이름이라 kind를 비워요
create or replace function public.received_notes()
returns table (id uuid, kind text, label text, content text, updated_at timestamptz, answer text, memo text)
language sql stable security definer set search_path = public as $$
  select n.id, case when n.kind ~ '^c_' then null else n.kind end, n.label, n.content, n.updated_at, a.answer, a.memo
  from public.partner_notes n
  left join public.note_answers a on a.note_id = n.id and a.answerer_id = auth.uid()
  where n.shown_to = auth.uid() and public.is_partner(n.author_id) and n.kind not in ('moment', 'idea', 'promise', 'letter')
  order by n.shown_at desc nulls last, n.id;
$$;

-- 맞아(yes) / 아니야(no)와 한 줄. ans가 null이면 답을 거둬요.
-- base는 화면에서 본 글의 updated_at. 결과: new(처음 답함), ok, stale(그 사이 글이 바뀜), gone(지웠거나 감춤)
create or replace function public.answer_note(note uuid, base timestamptz, ans text, say text)
returns text language plpgsql security definer set search_path = public as $$
declare seen timestamptz; had boolean;
begin
  select updated_at into seen from public.partner_notes
  where id = note and shown_to = auth.uid() and public.is_partner(author_id) and kind not in ('moment', 'idea', 'promise', 'letter') for update;
  if not found then return 'gone'; end if;
  if seen is distinct from base then return 'stale'; end if;
  if ans is null then
    delete from public.note_answers where note_id = note and answerer_id = auth.uid();
    return 'ok';
  end if;
  had := exists (select 1 from public.note_answers where note_id = note and answerer_id = auth.uid());
  insert into public.note_answers (note_id, answerer_id, answer, memo) values (note, auth.uid(), ans, nullif(trim(say), ''))
  on conflict (note_id, answerer_id) do update set answer = excluded.answer, memo = excluded.memo, updated_at = now();
  return case when had then 'ok' else 'new' end;
end $$;

revoke execute on function public.partner_note_edited(), public.received_notes(), public.answer_note(uuid, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.received_notes(), public.answer_note(uuid, timestamptz, text, text) to authenticated;

-- ── 노트 공개 규칙 통일 (2026-12-28) ──
-- 모든 분류가 처음엔 나만 보기이고, 보여주기를 켠 글만 상대가 봐요. 여러 번 실행해도 괜찮아요.
-- 전에는 순간, 해주고 싶은 것, 다짐, 하고 싶은 말을 함수가 늘 걸러 냈어요. 혹시 그때 켜진 채 남은 글이 이번에 새로 보이지 않게, 처음 한 번만 나만 보기로 맞춰요.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.note_answers'::regclass and conname = 'note_answers_answer_check' and pg_get_constraintdef(oid) like '%note%'
  ) then
    update public.partner_notes set shown_to = null, shown_at = null
    where shown_to is not null and kind in ('moment', 'idea', 'promise', 'letter');
    alter table public.note_answers drop constraint if exists note_answers_answer_check;
    -- note: 맞고 틀림이 없는 글에 한 줄만 남긴 것
    alter table public.note_answers add constraint note_answers_answer_check check (answer in ('yes', 'no', 'note'));
  end if;
end $$;

-- 지금 상대가 나에게 보여준 노트와 내가 한 답. 직접 만든 분류는 상대만 아는 이름이라 kind를 비워요
create or replace function public.received_notes()
returns table (id uuid, kind text, label text, content text, updated_at timestamptz, answer text, memo text)
language sql stable security definer set search_path = public as $$
  select n.id, case when n.kind ~ '^c_' then null else n.kind end, n.label, n.content, n.updated_at, a.answer, a.memo
  from public.partner_notes n
  left join public.note_answers a on a.note_id = n.id and a.answerer_id = auth.uid()
  where n.shown_to = auth.uid() and public.is_partner(n.author_id)
  order by n.shown_at desc nulls last, n.id;
$$;

-- 좋아하는 것, 싫어하는 것, 알아둘 것은 맞아(yes) / 아니야(no)와 한 줄, 나머지는 한 줄(note)만. ans가 null이면 답을 거둬요.
-- base는 화면에서 본 글의 updated_at. 결과: new(처음 답함), ok, stale(그 사이 글이 바뀜), gone(지웠거나 감춤)
create or replace function public.answer_note(note uuid, base timestamptz, ans text, say text)
returns text language plpgsql security definer set search_path = public as $$
declare seen timestamptz; k text; had boolean;
begin
  select updated_at, kind into seen, k from public.partner_notes
  where id = note and shown_to = auth.uid() and public.is_partner(author_id) for update;
  if not found then return 'gone'; end if;
  if seen is distinct from base then return 'stale'; end if;
  if ans is null then
    delete from public.note_answers where note_id = note and answerer_id = auth.uid();
    return 'ok';
  end if;
  if (ans = 'note') = (k in ('like', 'dislike', 'info')) or (ans = 'note' and coalesce(trim(say), '') = '') then
    raise exception 'bad answer';
  end if;
  had := exists (select 1 from public.note_answers where note_id = note and answerer_id = auth.uid());
  insert into public.note_answers (note_id, answerer_id, answer, memo) values (note, auth.uid(), ans, nullif(trim(say), ''))
  on conflict (note_id, answerer_id) do update set answer = excluded.answer, memo = excluded.memo, updated_at = now();
  return case when had then 'ok' else 'new' end;
end $$;

revoke execute on function public.received_notes(), public.answer_note(uuid, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.received_notes(), public.answer_note(uuid, timestamptz, text, text) to authenticated;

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

-- ── 위시 분류의 형식 (2026-12-30) ──
-- 직접 만든 분류에 칸 하나를 더해요. 지금 있는 분류는 모두 "함께 할 일"(지금 모양)이 되고, 위시는 바뀌지 않아요. 여러 번 실행해도 괜찮아요.
begin;
set local lock_timeout = '10s';
alter table public.wish_kinds add column if not exists form text not null default 'todo';
alter table public.wish_kinds drop constraint if exists wish_kinds_form_check;
alter table public.wish_kinds add constraint wish_kinds_form_check
  check (form in ('todo', 'place', 'food', 'watch', 'buy', 'check', 'each'));
grant update (form) on public.wish_kinds to authenticated;
commit;

-- ── 컨디션 기록 (2026-12-30) ──
-- 챙김 달력 안에서 아침·점심·저녁의 몸, 속, 심장, 증상과 하루에 한 번 적는 잠, 한 일, 물, 카페인, 스트레스, 더위를 적어요.
-- 쓴 사람만 읽고 쓸 수 있고, 상대는 partner_cycle()로 켜 둔 것만 봐요. 하루에 한 번 적는 것은 어떤 설정이어도 나가지 않아요.
-- 주의: cycle_logs처럼 실시간(supabase_realtime)에 넣지 마세요. 지금 있는 기록은 바뀌지 않아요. 여러 번 실행해도 괜찮아요.
begin;
set local lock_timeout = '10s';

-- 컨디션을 상대에게 보여 줄지 (통증·증상을 이미 보여 주던 사람도 꺼진 채로 시작해요), 평소 자는 시간(분)
alter table public.cycle_settings add column if not exists share_body boolean not null default false;
alter table public.cycle_settings add column if not exists usual_sleep smallint not null default 420 check (usual_sleep between 0 and 1440);

create table if not exists public.cycle_days (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  -- 몸 0 괜찮아요 1 조금 2 많이 힘들어요 / 속 0 소화 잘돼요 1 배불러요 2 더부룩해요 3 안 먹었어요 / 심장 0 편안해요 1 조금 2 많이 두근
  am_body smallint check (am_body between 0 and 2),
  am_belly smallint check (am_belly between 0 and 3),
  am_heart smallint check (am_heart between 0 and 2),
  am_symptoms text[] not null default '{}' check (cardinality(am_symptoms) <= 30),
  noon_body smallint check (noon_body between 0 and 2),
  noon_belly smallint check (noon_belly between 0 and 3),
  noon_heart smallint check (noon_heart between 0 and 2),
  noon_symptoms text[] not null default '{}' check (cardinality(noon_symptoms) <= 30),
  pm_body smallint check (pm_body between 0 and 2),
  pm_belly smallint check (pm_belly between 0 and 3),
  pm_heart smallint check (pm_heart between 0 and 2),
  pm_symptoms text[] not null default '{}' check (cardinality(pm_symptoms) <= 30),
  sleep_min smallint check (sleep_min between 0 and 1440),
  water smallint check (water between 0 and 2),
  caffeine smallint check (caffeine between 0 and 2),
  stress smallint check (stress between 0 and 2),
  heat smallint check (heat between 0 and 2),
  -- 한 일(고른 것과 직접 더한 것), 하루가 0 여유로웠어요 1 보통 2 빡빡했어요
  did text[] not null default '{}' check (cardinality(did) <= 20 and char_length(array_to_string(did, '')) <= 400),
  busy smallint check (busy between 0 and 2),
  primary key (user_id, day)
);
alter table public.cycle_days enable row level security;
-- 건강 정보라서, 이 내용이 적힌 동의(2026-12-30부터)를 한 사람만 쓸 수 있어요. 읽고 지우는 것은 늘 돼요.
drop policy if exists "cycle days read" on public.cycle_days;
create policy "cycle days read" on public.cycle_days for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "cycle days delete" on public.cycle_days;
create policy "cycle days delete" on public.cycle_days for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists "cycle days add" on public.cycle_days;
create policy "cycle days add" on public.cycle_days for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.consents c where c.user_id = (select auth.uid()) and c.kind = 'cycle' and c.version >= '2026-12-30' and c.withdrawn_at is null)
);
drop policy if exists "cycle days edit" on public.cycle_days;
create policy "cycle days edit" on public.cycle_days for update to authenticated using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.consents c where c.user_id = (select auth.uid()) and c.kind = 'cycle' and c.version >= '2026-12-30' and c.withdrawn_at is null)
);
revoke all on public.cycle_days from anon, authenticated;
grant select, insert, update, delete on public.cycle_days to authenticated;

-- 상대가 볼 수 있는 것: body와 days(때마다 적은 것만)를 더했어요. 잠, 한 일, 물, 카페인, 스트레스, 더위는 넣지 않아요.
create or replace function public.partner_cycle()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'dates', s.share_dates,
    'ovulation', s.share_dates and s.share_ovulation and s.track_ovulation,
    'symptoms', s.share_symptoms,
    'body', s.share_body,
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
    ), '[]'::jsonb) else '[]'::jsonb end,
    'days', case when s.share_body then coalesce((
      select jsonb_agg(jsonb_build_object(
        'day', d.day,
        'am_body', d.am_body, 'am_belly', d.am_belly, 'am_heart', d.am_heart, 'am_symptoms', d.am_symptoms,
        'noon_body', d.noon_body, 'noon_belly', d.noon_belly, 'noon_heart', d.noon_heart, 'noon_symptoms', d.noon_symptoms,
        'pm_body', d.pm_body, 'pm_belly', d.pm_belly, 'pm_heart', d.pm_heart, 'pm_symptoms', d.pm_symptoms
      ) order by d.day)
      from public.cycle_days d
      where d.user_id = s.user_id and d.day > current_date - 120
        and (num_nonnulls(d.am_body, d.am_belly, d.am_heart, d.noon_body, d.noon_belly, d.noon_heart, d.pm_body, d.pm_belly, d.pm_heart) > 0
          or cardinality(d.am_symptoms) + cardinality(d.noon_symptoms) + cardinality(d.pm_symptoms) > 0)
    ), '[]'::jsonb) else '[]'::jsonb end
  )
  from public.cycle_settings s
  where public.is_partner(s.user_id)
    and (s.share_dates or s.share_symptoms or s.share_body)
  limit 1;
$$;

-- 내 기록 모두 지우기에 컨디션도
create or replace function public.clear_my_cycle()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.cycle_days where user_id = auth.uid();
  delete from public.cycle_logs where user_id = auth.uid();
  delete from public.cycle_periods where user_id = auth.uid();
  delete from public.cycle_settings where user_id = auth.uid();
  update public.consents set withdrawn_at = now() where user_id = auth.uid() and kind = 'cycle' and withdrawn_at is null;
end $$;
commit;

-- ── 진료 때 보여 주기 (2026-12-30) ──
-- 진료 받은 날과 그날 말한 것(약이 바뀐 것, 물어볼 것). day가 비어 있는 한 줄은 다음 진료에 말할 것이에요.
-- 쓴 사람만 읽고 쓸 수 있고, 상대에게 나가는 길은 없어요. 실시간(supabase_realtime)에 넣지 마세요. 여러 번 실행해도 괜찮아요.
begin;
set local lock_timeout = '10s';
create table if not exists public.cycle_visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date,
  meds text check (char_length(meds) <= 500),
  asks text check (char_length(asks) <= 500),
  unique nulls not distinct (user_id, day)
);
alter table public.cycle_visits enable row level security;
drop policy if exists "cycle visits read" on public.cycle_visits;
create policy "cycle visits read" on public.cycle_visits for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "cycle visits delete" on public.cycle_visits;
create policy "cycle visits delete" on public.cycle_visits for delete to authenticated using (user_id = (select auth.uid()));
-- 이 내용이 적힌 동의(2026-12-30-2부터)를 한 사람만 쓸 수 있어요
drop policy if exists "cycle visits add" on public.cycle_visits;
create policy "cycle visits add" on public.cycle_visits for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.consents c where c.user_id = (select auth.uid()) and c.kind = 'cycle' and c.version >= '2026-12-30-2' and c.withdrawn_at is null)
);
drop policy if exists "cycle visits edit" on public.cycle_visits;
create policy "cycle visits edit" on public.cycle_visits for update to authenticated using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.consents c where c.user_id = (select auth.uid()) and c.kind = 'cycle' and c.version >= '2026-12-30-2' and c.withdrawn_at is null)
);
revoke all on public.cycle_visits from anon, authenticated;
grant select, insert, update, delete on public.cycle_visits to authenticated;

-- 내 기록 모두 지우기에 진료도
create or replace function public.clear_my_cycle()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.cycle_visits where user_id = auth.uid();
  delete from public.cycle_days where user_id = auth.uid();
  delete from public.cycle_logs where user_id = auth.uid();
  delete from public.cycle_periods where user_id = auth.uid();
  delete from public.cycle_settings where user_id = auth.uid();
  update public.consents set withdrawn_at = now() where user_id = auth.uid() and kind = 'cycle' and withdrawn_at is null;
end $$;
commit;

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

-- ── 위시 순서 바꾸기 (2026-12-30): 꾹 눌러 옮긴 순서를 저장해요. 큰 값이 위예요. 순서는 두 사람이 같이 써요 ──

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'wishes' and column_name = 'sort'
  ) then
    alter table public.wishes add column sort double precision;
    -- 지금 보이는 순서 그대로: 새것이 위, 둘 다 원하는 것(♥)은 그보다 위
    update public.wishes set sort = case
      when liked_at is not null and not done then extract(epoch from now()) + extract(epoch from created_at) / 1e10
      else extract(epoch from created_at)
    end;
    alter table public.wishes alter column sort set default extract(epoch from clock_timestamp());
    alter table public.wishes alter column sort set not null;
  end if;
end $$;

-- 받은 순서대로 한 번에 저장해요. 권한(RLS)은 부른 사람 그대로라 우리 위시만 바뀌어요.
create or replace function public.reorder_wishes(ids uuid[])
returns void language sql security invoker set search_path = public as $$
  with top as (select max(sort) as s from public.wishes where id = any (ids))
  update public.wishes w
  set sort = top.s - (o.ord - 1) * 0.001
  from unnest(ids) with ordinality as o(id, ord), top
  where w.id = o.id;
$$;
revoke execute on function public.reorder_wishes(uuid[]) from public, anon;
grant execute on function public.reorder_wishes(uuid[]) to authenticated;
commit;
