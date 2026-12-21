-- 댓글 고치기: 내 댓글만 고칠 수 있고, 고친 시각을 남겨 "수정됨"으로 보여줘요.
-- 여러 번 실행해도 괜찮아요.
alter table public.comments add column if not exists edited_at timestamptz;
drop policy if exists "comments update own" on public.comments;
create policy "comments update own" on public.comments for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
