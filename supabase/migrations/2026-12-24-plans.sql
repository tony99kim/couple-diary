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
