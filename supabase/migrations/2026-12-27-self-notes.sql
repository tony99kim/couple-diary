
-- ── 나에 대해 적는 노트 (2026-12-27) ──
-- 노트의 "나" 칸이에요. 처음에는 쓴 사람만 보고, "알려주기"를 누른 것만 그때의 상대에게 보여요.
-- 누구에게 알려줬는지(shared_with)를 남겨서, 연결을 끊으면 안 보이고 다른 사람과 새로 연결해도 보이지 않아요.
-- 표와 함수만 새로 만들고, 지금 있는 노트(partner_notes)는 건드리지 않아요. 여러 번 실행해도 괜찮아요.
-- 주의: 이 표는 실시간(supabase_realtime)에 넣지 마세요. 실시간의 "삭제" 신호는 읽기 권한과 상관없이 상대에게도 가요.
create table if not exists public.self_notes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  shared_with uuid references public.profiles (id) on delete set null,
  shared_at timestamptz,
  -- 상대가 "알겠어"를 누른 때
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists self_notes_author_idx on public.self_notes (author_id, created_at desc);
create index if not exists self_notes_shared_idx on public.self_notes (shared_with) where shared_with is not null;

alter table public.self_notes enable row level security;
drop policy if exists "self notes read" on public.self_notes;
create policy "self notes read" on public.self_notes for select to authenticated
  using (author_id = (select auth.uid()) or (shared_with = (select auth.uid()) and public.is_partner(author_id)));
drop policy if exists "self notes insert own" on public.self_notes;
create policy "self notes insert own" on public.self_notes for insert to authenticated with check (author_id = (select auth.uid()));
drop policy if exists "self notes update own" on public.self_notes;
create policy "self notes update own" on public.self_notes for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
drop policy if exists "self notes delete own" on public.self_notes;
create policy "self notes delete own" on public.self_notes for delete to authenticated using (author_id = (select auth.uid()));

-- 앱은 글만 직접 쓰고 고쳐요. 알려주기와 "알겠어"는 아래 함수로만 바뀌어요
revoke all on public.self_notes from anon, authenticated;
grant select, delete on public.self_notes to authenticated;
grant insert (id, content) on public.self_notes to authenticated;
grant update (content, updated_at) on public.self_notes to authenticated;

-- 글을 고치면 상대가 "알겠어"를 누른 건 예전 글이라 다시 물어봐요
create or replace function public.self_note_edited()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.content is distinct from old.content then new.seen_at := null; end if;
  return new;
end $$;
drop trigger if exists self_note_edited on public.self_notes;
create trigger self_note_edited before update on public.self_notes for each row execute function public.self_note_edited();

-- 지금 상대에게 알려줘요. 화면에서 본 글(base)과 다르면 아무것도 안 해요. 새로 알려줬을 때만 true
create or replace function public.share_self_note(note_id uuid, base timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
declare other uuid;
begin
  select id into other from public.profiles where couple_id = public.my_couple_id() and id <> auth.uid() limit 1;
  if other is null then return false; end if;
  update public.self_notes set shared_with = other, shared_at = now(), seen_at = null
  where id = note_id and author_id = auth.uid() and updated_at = base and shared_with is distinct from other;
  return found;
end $$;

-- 다시 나만 보기로 돌려요
create or replace function public.unshare_self_note(note_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.self_notes set shared_with = null, shared_at = null, seen_at = null
  where id = note_id and author_id = auth.uid();
  return found;
end $$;

-- 상대가 알려준 글에 "알겠어". 그 사이 글이 바뀌었거나 나만 보기로 돌렸으면 false
create or replace function public.ack_self_note(note_id uuid, base timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.self_notes set seen_at = coalesce(seen_at, now())
  where id = note_id and shared_with = auth.uid() and public.is_partner(author_id) and updated_at = base;
  return found;
end $$;

revoke execute on function public.share_self_note(uuid, timestamptz), public.unshare_self_note(uuid), public.ack_self_note(uuid, timestamptz) from public, anon;
grant execute on function public.share_self_note(uuid, timestamptz), public.unshare_self_note(uuid), public.ack_self_note(uuid, timestamptz) to authenticated;
