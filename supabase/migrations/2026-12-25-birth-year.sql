-- ── 생일에 태어난 해 (2026-12-25) ──
-- 'MM-DD'만 받던 생일 칸이 'YYYY-MM-DD'도 받게 해요. 해는 안 넣어도 돼요.
-- 지금 있는 기록은 건드리지 않아요. 여러 번 실행해도 괜찮아요.
alter table public.profiles drop constraint if exists profiles_birthday_check;
alter table public.profiles add constraint profiles_birthday_check
  check (birthday ~ '^((19|20)[0-9]{2}-)?(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
