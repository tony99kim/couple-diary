-- 상대방 노트 (2026-12-23): 상대에 대해 나만 보게 적어 두는 노트예요.
-- 여러 번 실행해도 괜찮아요.
-- 주의: 이 표는 실시간(supabase_realtime)에 넣지 마세요. 실시간의 "삭제" 신호는 읽기 권한과 상관없이 상대에게도 가요.

create table if not exists public.partner_notes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('like', 'dislike', 'info', 'moment', 'idea', 'promise', 'letter')),
  label text check (char_length(label) <= 20),
  content text not null check (char_length(content) between 1 and 5000),
  pinned boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists partner_notes_idx on public.partner_notes (author_id, created_at desc);

-- 읽기·쓰기·고치기·지우기 모두 쓴 사람만
alter table public.partner_notes enable row level security;
drop policy if exists "partner notes own" on public.partner_notes;
create policy "partner notes own" on public.partner_notes for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
revoke all on public.partner_notes from anon;
grant select, insert, update, delete on public.partner_notes to authenticated;
