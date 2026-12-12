-- 2026-12-13: "이거 필요해"를 여러 개 고를 수 있게 (예: comfort,call). 여러 번 실행해도 안전해요.
alter table public.profiles drop constraint if exists profiles_mood_need_check;
alter table public.profiles add constraint profiles_mood_need_check check (char_length(mood_need) <= 100);
