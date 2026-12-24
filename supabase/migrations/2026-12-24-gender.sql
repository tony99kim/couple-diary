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
