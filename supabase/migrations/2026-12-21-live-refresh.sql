-- 실시간 반영 넓히기: 기도·질문 답·일기·댓글·하트·위시·마음 반응·알림이 바뀌면 열려 있는 화면이 바로 바뀌어요.
-- 각 표의 읽기 권한(RLS)은 그대로라서 상대의 비공개 일기·임시저장본, 내가 답하기 전 상대 답은 오지 않아요.
-- 여러 번 실행해도 괜찮아요.
do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'prayers', 'answers', 'diaries', 'comments', 'reactions', 'wishes', 'mood_pings', 'notices'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
