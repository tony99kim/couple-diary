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
