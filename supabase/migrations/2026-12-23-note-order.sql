-- 노트 순서 바꾸기 (2026-12-23): 꾹 눌러 옮긴 순서를 저장해요. 큰 값이 위예요.
-- 여러 번 실행해도 괜찮아요. 앱 배포 전에 먼저 실행해 주세요.

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'partner_notes' and column_name = 'sort'
  ) then
    alter table public.partner_notes add column sort double precision;
    -- 지금 보이는 순서 그대로 (새것이 위)
    update public.partner_notes set sort = extract(epoch from created_at);
    alter table public.partner_notes alter column sort set default extract(epoch from clock_timestamp());
    alter table public.partner_notes alter column sort set not null;
  end if;
end $$;

-- 받은 순서대로 한 번에 저장해요. 권한(RLS)은 부른 사람 그대로라 내 노트만 바뀌어요.
create or replace function public.reorder_partner_notes(ids uuid[])
returns void language sql security invoker set search_path = public as $$
  with top as (select max(sort) as s from public.partner_notes where id = any (ids))
  update public.partner_notes n
  set sort = top.s - (o.ord - 1) * 0.001
  from unnest(ids) with ordinality as o(id, ord), top
  where n.id = o.id;
$$;
revoke execute on function public.reorder_partner_notes(uuid[]) from public, anon;
grant execute on function public.reorder_partner_notes(uuid[]) to authenticated;
