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
