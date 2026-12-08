-- 우리 교환일기 DB 스키마
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 하세요. 여러 번 실행해도 안전해요.
-- 가입은 allowed_emails 에 등록된 두 이메일만 가능해서, "로그인한 사람" = 우리 둘이에요.

-- ── 가입 가능한 이메일 (우리 둘) ─────────────────────────
create table if not exists public.allowed_emails (
  email text primary key
);
alter table public.allowed_emails enable row level security; -- 정책 없음 = 앱에서 읽기/쓰기 불가
-- 두 사람 이메일 등록 예시:
-- insert into public.allowed_emails (email) values ('me@example.com'), ('her@example.com') on conflict do nothing;

create or replace function public.check_allowed_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.allowed_emails where email = lower(new.email)) then
    raise exception 'signup not allowed for this email';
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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists diaries_created_at_idx on public.diaries (created_at desc);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  diary_id uuid not null references public.diaries (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);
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

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- 일기: 공개 일기는 둘 다, 비공개 일기는 쓴 사람만
drop policy if exists "diaries read" on public.diaries;
create policy "diaries read" on public.diaries for select to authenticated
  using (not is_private or author_id = auth.uid());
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

-- 기도: 둘 다 읽고, 자기 것만 쓰기
drop policy if exists "prayers read" on public.prayers;
create policy "prayers read" on public.prayers for select to authenticated using (true);
drop policy if exists "prayers insert own" on public.prayers;
create policy "prayers insert own" on public.prayers for insert to authenticated
  with check (author_id = auth.uid());
drop policy if exists "prayers update own" on public.prayers;
create policy "prayers update own" on public.prayers for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

-- 위시리스트: 둘이 함께 쓰는 목록 (다녀옴 체크는 누구나, 삭제는 쓴 사람만)
drop policy if exists "wishes read" on public.wishes;
create policy "wishes read" on public.wishes for select to authenticated using (true);
drop policy if exists "wishes insert own" on public.wishes;
create policy "wishes insert own" on public.wishes for insert to authenticated
  with check (author_id = auth.uid());
drop policy if exists "wishes update" on public.wishes;
create policy "wishes update" on public.wishes for update to authenticated using (true) with check (true);
drop policy if exists "wishes delete own" on public.wishes;
create policy "wishes delete own" on public.wishes for delete to authenticated
  using (author_id = auth.uid());

-- 푸시 구독: 자기 것만 (알림 발송은 서버가 secret key로 읽어요)
drop policy if exists "push own" on public.push_subscriptions;
create policy "push own" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── Data API 권한 (프로젝트 생성 때 자동 부여를 껐을 때 대비) ──────────
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
