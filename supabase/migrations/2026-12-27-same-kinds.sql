
-- ── 같은 분류를 둘이 같이 채우는 노트 (2026-12-27) ──
-- 나에 대해 적은 글(self_notes)도 원래 노트처럼 분류와 순서를 가져요. 이미 적은 글은 보여준 상태 그대로 "속마음"(heart)에 들어가요.
-- 지금 있는 글은 지우거나 고치지 않아요. 여러 번 실행해도 괜찮아요.
alter table public.self_notes add column if not exists kind text not null default 'heart'
  check (kind in ('like', 'dislike', 'info', 'heart'));

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'self_notes' and column_name = 'sort'
  ) then
    alter table public.self_notes add column sort double precision;
    -- 지금 보이는 순서 그대로 (새것이 위)
    update public.self_notes set sort = extract(epoch from created_at) where sort is null;
    alter table public.self_notes alter column sort set default extract(epoch from clock_timestamp());
    alter table public.self_notes alter column sort set not null;
  end if;
end $$;
grant insert (kind, sort) on public.self_notes to authenticated;
grant update (kind, sort) on public.self_notes to authenticated;

-- 상대에 대한 노트에도 "속마음" 분류
alter table public.partner_notes drop constraint if exists partner_notes_kind_check;
alter table public.partner_notes add constraint partner_notes_kind_check
  check (kind in ('like', 'dislike', 'info', 'heart', 'moment', 'idea', 'promise', 'letter') or kind ~ '^c_[a-z0-9]{8,20}$');

-- 받은 순서대로 한 번에 저장해요. 권한(RLS)은 부른 사람 그대로라 내 글만 바뀌어요.
create or replace function public.reorder_self_notes(ids uuid[])
returns void language sql security invoker set search_path = public as $$
  with top as (select max(sort) as s from public.self_notes where id = any (ids) and author_id = auth.uid())
  update public.self_notes n
  set sort = top.s - (o.ord - 1) * 0.001
  from unnest(ids) with ordinality as o(id, ord), top
  where n.id = o.id and n.author_id = auth.uid();
$$;

-- 내 글 여러 개를 지금 상대에게 보여줘요. 새로 보여준 개수를 돌려줘요
create or replace function public.share_self_notes(ids uuid[])
returns int language plpgsql security definer set search_path = public as $$
declare other uuid; n int;
begin
  select id into other from public.profiles where couple_id = public.my_couple_id() and id <> auth.uid() limit 1;
  if other is null then return 0; end if;
  update public.self_notes set shared_with = other, shared_at = now(), seen_at = null
  where id = any (ids) and author_id = auth.uid() and shared_with is distinct from other;
  get diagnostics n = row_count;
  return n;
end $$;

-- 상대가 보여준 것을 봤다고 표시해요 (새로 온 점을 지워요). 속마음은 "알겠어"를 눌러야 해서 빼요
create or replace function public.see_self_notes(ids uuid[])
returns void language sql security definer set search_path = public as $$
  update public.self_notes set seen_at = now()
  where id = any (ids) and shared_with = auth.uid() and public.is_partner(author_id) and kind <> 'heart' and seen_at is null;
$$;

-- 글이나 분류가 바뀌면 "알겠어"와 본 표시를 풀어요 (속마음으로 옮긴 글이 이미 "알겠어"로 보이지 않게)
create or replace function public.self_note_edited()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.content is distinct from old.content or new.title is distinct from old.title or new.kind is distinct from old.kind then
    new.seen_at := null;
  end if;
  return new;
end $$;

revoke execute on function public.reorder_self_notes(uuid[]), public.share_self_notes(uuid[]), public.see_self_notes(uuid[]) from public, anon;
grant execute on function public.reorder_self_notes(uuid[]), public.share_self_notes(uuid[]), public.see_self_notes(uuid[]) to authenticated;
