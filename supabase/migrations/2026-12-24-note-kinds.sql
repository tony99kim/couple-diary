
-- ── 노트 분류 바꾸기, 노트를 위시·일기로 옮기기 (2026-12-24) ──

-- 직접 만든 분류("c_"로 시작)도 담을 수 있게
alter table public.partner_notes drop constraint if exists partner_notes_kind_check;
alter table public.partner_notes add constraint partner_notes_kind_check
  check (kind in ('like', 'dislike', 'info', 'moment', 'idea', 'promise', 'letter') or kind ~ '^c_[a-z0-9]{8,20}$');

-- 사람마다 하나: 분류의 순서, 이름, 숨김. 노트처럼 나만 볼 수 있고, 실시간(supabase_realtime)에 넣지 마세요.
create table if not exists public.note_settings (
  author_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  kinds jsonb not null check (jsonb_typeof(kinds) = 'array' and pg_column_size(kinds) < 20000),
  updated_at timestamptz not null default now()
);
alter table public.note_settings enable row level security;
drop policy if exists "note settings own" on public.note_settings;
create policy "note settings own" on public.note_settings for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
revoke all on public.note_settings from anon;
grant select, insert, update, delete on public.note_settings to authenticated;

-- 옮기기는 "노트 지우기 + 새로 담기"를 한 번에 해요. 하나라도 안 되면 둘 다 없던 일이 되고, 두 번 눌러도 한 번만 옮겨져요.
-- 권한(RLS)은 부른 사람 그대로예요. 그 사이 고쳤거나 지운 노트면 아무것도 안 하고 null을 돌려줘요.
create or replace function public.move_note_to_wish(
  note_id uuid, base timestamptz, w_kind text, w_title text, w_url text, w_memo text, w_trip boolean
) returns uuid language plpgsql security invoker set search_path = public as $$
declare new_id uuid;
begin
  delete from public.partner_notes where id = note_id and author_id = auth.uid() and updated_at = base;
  if not found then return null; end if;
  insert into public.wishes (kind, title, url, memo, trip)
  values (w_kind, w_title, w_url, w_memo, w_trip) returning id into new_id;
  return new_id;
end $$;

-- 일기는 임시저장으로 담겨서, 직접 올리기 전에는 상대가 볼 수 없어요
create or replace function public.move_note_to_diary(note_id uuid, base timestamptz)
returns uuid language plpgsql security invoker set search_path = public as $$
declare body text; new_id uuid;
begin
  delete from public.partner_notes where id = note_id and author_id = auth.uid() and updated_at = base
  returning content into body;
  if not found then return null; end if;
  insert into public.diaries (content, is_draft) values (body, true) returning id into new_id;
  return new_id;
end $$;

revoke execute on function public.move_note_to_wish(uuid, timestamptz, text, text, text, text, boolean) from public, anon;
revoke execute on function public.move_note_to_diary(uuid, timestamptz) from public, anon;
grant execute on function public.move_note_to_wish(uuid, timestamptz, text, text, text, text, boolean) to authenticated;
grant execute on function public.move_note_to_diary(uuid, timestamptz) to authenticated;
