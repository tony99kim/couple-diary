
-- ── 상대방 노트를 골라 보여주고 답 받기 (2026-12-28) ──
-- 지금 있는 노트는 모두 나만 보기 그대로예요. 여러 번 실행해도 괜찮아요.
-- 상대에게는 표를 직접 열어 주지 않고, 보여준 노트의 글만 received_notes 함수로 돌려줘요 (고정, 순서, 직접 만든 분류는 안 보여요).
alter table public.partner_notes add column if not exists shown_to uuid references public.profiles (id) on delete set null;
alter table public.partner_notes add column if not exists shown_at timestamptz;
create index if not exists partner_notes_shown_idx on public.partner_notes (shown_to) where shown_to is not null;

-- 답은 답한 사람의 것이라 따로 둬요 (답한 사람이 계정을 지우면 같이 지워져요). 이 표도 실시간에 넣지 마세요.
create table if not exists public.note_answers (
  note_id uuid not null references public.partner_notes (id) on delete cascade,
  answerer_id uuid not null references public.profiles (id) on delete cascade,
  answer text not null check (answer in ('yes', 'no')),
  memo text check (char_length(memo) between 1 and 200),
  updated_at timestamptz not null default now(),
  primary key (note_id, answerer_id)
);
create index if not exists note_answers_answerer_idx on public.note_answers (answerer_id);
alter table public.note_answers enable row level security;
-- 노트를 쓴 사람은 지금 상대의 답을 읽기만 해요. 답은 answer_note 함수로만 적어요.
drop policy if exists "note answers read" on public.note_answers;
create policy "note answers read" on public.note_answers for select to authenticated
  using (public.is_partner(answerer_id) and exists (
    select 1 from public.partner_notes n where n.id = note_id and n.author_id = auth.uid() and n.shown_to = answerer_id
  ));
revoke all on public.note_answers from anon, authenticated;
grant select on public.note_answers to authenticated;

-- 글이나 분류가 바뀌면 예전 글에 한 답이라 지워요
create or replace function public.partner_note_edited()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.content is distinct from old.content or new.label is distinct from old.label or new.kind is distinct from old.kind then
    delete from public.note_answers where note_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists partner_note_edited on public.partner_notes;
create trigger partner_note_edited after update on public.partner_notes for each row execute function public.partner_note_edited();

-- 지금 상대가 나에게 보여준 노트와 내가 한 답. 순간, 해주고 싶은 것, 다짐, 하고 싶은 말은 늘 쓴 사람만 봐요. 직접 만든 분류는 상대만 아는 이름이라 kind를 비워요
create or replace function public.received_notes()
returns table (id uuid, kind text, label text, content text, updated_at timestamptz, answer text, memo text)
language sql stable security definer set search_path = public as $$
  select n.id, case when n.kind ~ '^c_' then null else n.kind end, n.label, n.content, n.updated_at, a.answer, a.memo
  from public.partner_notes n
  left join public.note_answers a on a.note_id = n.id and a.answerer_id = auth.uid()
  where n.shown_to = auth.uid() and public.is_partner(n.author_id) and n.kind not in ('moment', 'idea', 'promise', 'letter')
  order by n.shown_at desc nulls last, n.id;
$$;

-- 맞아(yes) / 아니야(no)와 한 줄. ans가 null이면 답을 거둬요.
-- base는 화면에서 본 글의 updated_at. 결과: new(처음 답함), ok, stale(그 사이 글이 바뀜), gone(지웠거나 감춤)
create or replace function public.answer_note(note uuid, base timestamptz, ans text, say text)
returns text language plpgsql security definer set search_path = public as $$
declare seen timestamptz; had boolean;
begin
  select updated_at into seen from public.partner_notes
  where id = note and shown_to = auth.uid() and public.is_partner(author_id) and kind not in ('moment', 'idea', 'promise', 'letter') for update;
  if not found then return 'gone'; end if;
  if seen is distinct from base then return 'stale'; end if;
  if ans is null then
    delete from public.note_answers where note_id = note and answerer_id = auth.uid();
    return 'ok';
  end if;
  had := exists (select 1 from public.note_answers where note_id = note and answerer_id = auth.uid());
  insert into public.note_answers (note_id, answerer_id, answer, memo) values (note, auth.uid(), ans, nullif(trim(say), ''))
  on conflict (note_id, answerer_id) do update set answer = excluded.answer, memo = excluded.memo, updated_at = now();
  return case when had then 'ok' else 'new' end;
end $$;

revoke execute on function public.partner_note_edited(), public.received_notes(), public.answer_note(uuid, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.received_notes(), public.answer_note(uuid, timestamptz, text, text) to authenticated;
