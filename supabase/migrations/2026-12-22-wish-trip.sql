-- 가고 싶은 곳을 데이트 / 여행으로 나눠요 (2026-12-22)
alter table public.wishes add column if not exists trip boolean not null default false;

-- 지금 있는 여행 항목 옮기기 (이름에 "여행"이 들어간 곳, 소노캄 경주)
update public.wishes set trip = true
where kind = 'place' and trip = false and (title like '%여행%' or title like '%경주%');
