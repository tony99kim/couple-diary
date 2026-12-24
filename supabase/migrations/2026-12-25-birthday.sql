-- ── 생일 (2026-12-25) ──
-- 설정에서 각자 넣어요. 태어난 해는 받지 않고 월-일만 저장해요. 나와 연결된 상대만 볼 수 있어요 (profiles 권한 그대로).
-- 새 칸만 만들고, 지금 있는 기록은 건드리지 않아요. 여러 번 실행해도 괜찮아요.
alter table public.profiles add column if not exists birthday text
  check (birthday ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
