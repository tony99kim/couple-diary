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
