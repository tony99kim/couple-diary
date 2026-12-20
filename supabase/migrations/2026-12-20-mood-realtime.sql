-- 마음 실시간 반영: 상대가 마음·한마디를 바꾸면 내 홈 화면이 바로 바뀌어요.
-- 여러 번 실행해도 괜찮아요.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;
