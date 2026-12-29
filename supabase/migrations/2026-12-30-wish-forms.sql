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
