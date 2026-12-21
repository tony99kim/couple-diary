-- 의견 보내기 화면도 실시간으로: 상대가 의견을 보내거나 상태(고치는 중·반영 완료)를 바꾸면 열려 있는 화면이 바로 바뀌어요.
-- 여러 번 실행해도 괜찮아요.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'feedback'
  ) then
    alter publication supabase_realtime add table public.feedback;
  end if;
end $$;
