-- ── 다른 커플에게 열 준비 (2026-12-25) ──
-- 운영자, 동의 기록, 의견을 운영자에게 보내기. 지금 있는 기록은 지우거나 고치지 않아요. 여러 번 실행해도 괜찮아요.
-- 실행한 뒤 운영자를 한 번 정해 주세요 (이메일은 저장소에 적지 마세요):
--   insert into public.operators (user_id) select id from auth.users where email = '운영자 이메일' on conflict do nothing;
begin;
set local lock_timeout = '10s';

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
