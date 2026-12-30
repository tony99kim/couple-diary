-- ── 캐릭터 안경 (2026-12-30) ──
-- 안경을 쓸지 벗을지 골라요. null이면 옷 그림에 그려진 대로예요. 여러 번 실행해도 괜찮아요.
alter table public.dot_friends add column if not exists glasses boolean;
grant update (glasses) on public.dot_friends to authenticated;
