-- 2026-12-12: 위시는 둘 다 고치고 지울 수 있게 (Supabase > SQL Editor에서 한 번 실행, 여러 번 실행해도 안전해요)
drop policy if exists "wishes delete own" on public.wishes;
drop policy if exists "wishes delete" on public.wishes;
create policy "wishes delete" on public.wishes for delete to authenticated using (true);
