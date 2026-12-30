-- ── 안 쓰는 표 지우기 (2026-12-30) ──
-- 나에 대해 적던 노트(self_notes)는 "골라 보여주고 답 받기"로 바뀐 뒤 쓰지 않아요. 표와 그 함수만 지워요.
-- 글이 하나라도 있으면 아무것도 지우지 않고 멈춰요. 여러 번 실행해도 괜찮아요. 지운 뒤에는 되돌릴 수 없어요.
do $$
begin
  if to_regclass('public.self_notes') is null then return; end if;
  lock table public.self_notes in access exclusive mode;
  if exists (select 1 from public.self_notes) then
    raise exception 'self_notes에 글이 있어서 지우지 않았어요';
  end if;
  -- cascade를 쓰지 않아서, 여기에 기대는 다른 것이 있으면 멈춰요
  drop table public.self_notes;
end $$;
drop function if exists
  public.self_note_edited(),
  public.share_self_note(uuid, timestamptz),
  public.unshare_self_note(uuid),
  public.ack_self_note(uuid, timestamptz),
  public.reorder_self_notes(uuid[]),
  public.share_self_notes(uuid[]),
  public.see_self_notes(uuid[]);
