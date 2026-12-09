-- 2026-12-10 점검 수정: Supabase > SQL Editor에서 한 번만 실행하면 돼요 (여러 번 실행해도 안전해요).

-- 1) 나만 보기·임시저장 일기의 사진은 상대에게 안 보이게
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
    )
  );

-- 2) 로그인 안 한 사람은 DB 함수를 못 부르게
revoke execute on function public.has_answered(date) from public, anon;
revoke execute on function public.answered_users(date) from public, anon;
grant execute on function public.has_answered(date) to authenticated;
grant execute on function public.answered_users(date) to authenticated;
