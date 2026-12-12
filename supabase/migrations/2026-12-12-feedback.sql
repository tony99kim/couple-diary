-- 2026-12-12: 의견 보내기 (Supabase > SQL Editor에서 한 번 실행, 여러 번 실행해도 안전해요)
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('idea', 'bug', 'review')),
  content text not null check (char_length(content) <= 2000),
  photos text[] not null default '{}',
  status text not null default 'new' check (status in ('new', 'doing', 'done')),
  reply text check (char_length(reply) <= 500),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists feedback_idx on public.feedback (status, created_at desc);
alter table public.feedback enable row level security;
drop policy if exists "feedback read" on public.feedback;
create policy "feedback read" on public.feedback for select to authenticated using (true);
drop policy if exists "feedback insert own" on public.feedback;
create policy "feedback insert own" on public.feedback for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "feedback update" on public.feedback;
create policy "feedback update" on public.feedback for update to authenticated using (true) with check (true);
drop policy if exists "feedback delete own" on public.feedback;
create policy "feedback delete own" on public.feedback for delete to authenticated using (author_id = auth.uid());
grant select, insert, update, delete on public.feedback to authenticated;

-- 의견에 붙인 사진도 둘 다 볼 수 있게
drop policy if exists "photos read" on storage.objects;
create policy "photos read" on storage.objects for select to authenticated
  using (
    bucket_id = 'photos' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.diaries d
        where not d.is_private and not d.is_draft
          and replace(name, '/thumb/', '/') = any (d.photos)
      )
      or exists (
        select 1 from public.wishes w
        where replace(name, '/thumb/', '/') = any (w.photos)
      )
      or exists (
        select 1 from public.feedback f
        where replace(name, '/thumb/', '/') = any (f.photos)
      )
    )
  );
