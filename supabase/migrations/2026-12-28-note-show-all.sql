
-- ── 노트 공개 규칙 통일 (2026-12-28) ──
-- 모든 분류가 처음엔 나만 보기이고, 보여주기를 켠 글만 상대가 봐요. 여러 번 실행해도 괜찮아요.
-- 전에는 순간, 해주고 싶은 것, 다짐, 하고 싶은 말을 함수가 늘 걸러 냈어요. 혹시 그때 켜진 채 남은 글이 이번에 새로 보이지 않게, 처음 한 번만 나만 보기로 맞춰요.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.note_answers'::regclass and conname = 'note_answers_answer_check' and pg_get_constraintdef(oid) like '%note%'
  ) then
    update public.partner_notes set shown_to = null, shown_at = null
    where shown_to is not null and kind in ('moment', 'idea', 'promise', 'letter');
    alter table public.note_answers drop constraint if exists note_answers_answer_check;
    -- note: 맞고 틀림이 없는 글에 한 줄만 남긴 것
    alter table public.note_answers add constraint note_answers_answer_check check (answer in ('yes', 'no', 'note'));
  end if;
end $$;

-- 지금 상대가 나에게 보여준 노트와 내가 한 답. 직접 만든 분류는 상대만 아는 이름이라 kind를 비워요
create or replace function public.received_notes()
returns table (id uuid, kind text, label text, content text, updated_at timestamptz, answer text, memo text)
language sql stable security definer set search_path = public as $$
  select n.id, case when n.kind ~ '^c_' then null else n.kind end, n.label, n.content, n.updated_at, a.answer, a.memo
  from public.partner_notes n
  left join public.note_answers a on a.note_id = n.id and a.answerer_id = auth.uid()
  where n.shown_to = auth.uid() and public.is_partner(n.author_id)
  order by n.shown_at desc nulls last, n.id;
$$;

-- 좋아하는 것, 싫어하는 것, 알아둘 것은 맞아(yes) / 아니야(no)와 한 줄, 나머지는 한 줄(note)만. ans가 null이면 답을 거둬요.
-- base는 화면에서 본 글의 updated_at. 결과: new(처음 답함), ok, stale(그 사이 글이 바뀜), gone(지웠거나 감춤)
create or replace function public.answer_note(note uuid, base timestamptz, ans text, say text)
returns text language plpgsql security definer set search_path = public as $$
declare seen timestamptz; k text; had boolean;
begin
  select updated_at, kind into seen, k from public.partner_notes
  where id = note and shown_to = auth.uid() and public.is_partner(author_id) for update;
  if not found then return 'gone'; end if;
  if seen is distinct from base then return 'stale'; end if;
  if ans is null then
    delete from public.note_answers where note_id = note and answerer_id = auth.uid();
    return 'ok';
  end if;
  if (ans = 'note') = (k in ('like', 'dislike', 'info')) or (ans = 'note' and coalesce(trim(say), '') = '') then
    raise exception 'bad answer';
  end if;
  had := exists (select 1 from public.note_answers where note_id = note and answerer_id = auth.uid());
  insert into public.note_answers (note_id, answerer_id, answer, memo) values (note, auth.uid(), ans, nullif(trim(say), ''))
  on conflict (note_id, answerer_id) do update set answer = excluded.answer, memo = excluded.memo, updated_at = now();
  return case when had then 'ok' else 'new' end;
end $$;

revoke execute on function public.received_notes(), public.answer_note(uuid, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.received_notes(), public.answer_note(uuid, timestamptz, text, text) to authenticated;
