-- 위시 개선 (2026-12-22): 동네 태그, 나도 가고 싶어 ♥, 선물 가격대, 별점·또 가고 싶어요, 몰래 찜
-- 여러 번 실행해도 괜찮아요. 앱 배포 전에 먼저 실행해 주세요.

alter table public.wishes add column if not exists area text;
alter table public.wishes add column if not exists liked_at timestamptz;
alter table public.wishes add column if not exists price smallint;
alter table public.wishes add column if not exists rating smallint;
alter table public.wishes add column if not exists again boolean not null default false;

alter table public.wishes drop constraint if exists wishes_area_len;
alter table public.wishes add constraint wishes_area_len check (area is null or char_length(area) <= 20);
alter table public.wishes drop constraint if exists wishes_price_range;
alter table public.wishes add constraint wishes_price_range check (price is null or price between 1 and 4);
alter table public.wishes drop constraint if exists wishes_rating_range;
alter table public.wishes add constraint wishes_rating_range check (rating is null or rating between 1 and 5);

-- 몰래 찜: 찜한 사람만 볼 수 있어요 (선물 주인은 읽을 수 없어요)
create table if not exists public.gift_reservations (
  wish_id uuid not null references public.wishes (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wish_id, user_id)
);
alter table public.gift_reservations enable row level security;

drop policy if exists "reservations own" on public.gift_reservations;
create policy "reservations own" on public.gift_reservations for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.wishes w
      where w.id = wish_id and w.kind = 'gift' and w.author_id <> auth.uid()
    )
  );
