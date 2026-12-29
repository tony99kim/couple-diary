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
