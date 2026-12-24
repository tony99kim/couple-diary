-- ── 커플별로 나누기 전 백업 (2026-12-24) ──
-- 지금 있는 모든 표를 같은 DB 안의 따로 떨어진 곳(backup_20261224)에 그대로 복사해요. 원래 표는 읽기만 해요.
-- 앱이나 API로는 볼 수 없고 Supabase 대시보드에서만 보여요. 사진 파일은 이번에 건드리지 않아서 복사하지 않아요.
-- 여러 번 실행해도 처음 복사한 것이 남아요. 잘 되는 걸 확인하면 지워요: drop schema backup_20261224 cascade;
begin;
create schema if not exists backup_20261224;
revoke all on schema backup_20261224 from public;
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('create table if not exists backup_20261224.%I as table public.%I', t, t);
  end loop;
end $$;
commit;
