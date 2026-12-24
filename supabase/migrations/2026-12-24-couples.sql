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
begin;
set local lock_timeout = '10s';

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
commit;
