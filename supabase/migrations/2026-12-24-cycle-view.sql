-- ── 생리 달력: 보기만 하는 사람 (2026-12-24) ──
-- true면 기록을 시작하는 화면 대신 늘 상대의 달력을 보는 화면이 나와요. 누가 보는 사람인지는 이 저장소에 적지 않고 DB에서 정해요.
-- 여러 번 실행해도 괜찮아요.
alter table public.profiles add column if not exists cycle_view boolean not null default false;
