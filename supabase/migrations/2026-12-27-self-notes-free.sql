
-- ── 나를 적는 노트를 더 자유롭게 (2026-12-27) ──
-- 제목, 그림, 종이 색, 직접 이름 붙이는 묶음, 고정을 더하고 글을 5000자까지 적을 수 있게 해요.
-- 칸만 더하고, 지금 있는 글과 알려준 상태는 그대로예요. 여러 번 실행해도 괜찮아요.
alter table public.self_notes
  add column if not exists title text check (char_length(title) between 1 and 60),
  add column if not exists emoji text check (char_length(emoji) between 1 and 16),
  add column if not exists color text check (color in ('rose', 'butter', 'mint', 'sky', 'lilac')),
  add column if not exists topic text check (char_length(topic) between 1 and 12),
  add column if not exists pinned boolean not null default false;

-- 제목만 있어도 담을 수 있어요
alter table public.self_notes drop constraint if exists self_notes_content_check;
alter table public.self_notes add constraint self_notes_content_check
  check (char_length(content) <= 5000 and (content <> '' or title is not null));

-- 알려주기와 "알겠어"는 여전히 함수로만 바뀌어요
grant insert (title, emoji, color, topic) on public.self_notes to authenticated;
grant update (title, emoji, color, topic, pinned) on public.self_notes to authenticated;

-- 제목이나 글을 고치면 "알겠어"를 다시 받아요 (그림, 색, 묶음만 바꾸면 그대로)
create or replace function public.self_note_edited()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.content is distinct from old.content or new.title is distinct from old.title then new.seen_at := null; end if;
  return new;
end $$;
