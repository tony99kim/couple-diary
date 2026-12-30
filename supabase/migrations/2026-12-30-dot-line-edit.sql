-- ── 캐릭터 유행어 수정하기 (2026-12-30) ──
-- 새 표나 칸은 없어요. 지금 있는 유행어도 바뀌지 않아요. 여러 번 실행해도 괜찮아요.
-- "둘 다" 말하는 것과 내 캐릭터 것만 수정하고 지워요. 상대 캐릭터만 말하는 것은 상대만 바꿔요.
begin;
set local lock_timeout = '10s';
drop policy if exists "dot lines update" on public.dot_lines;
create policy "dot lines update" on public.dot_lines for update to authenticated
  using (couple_id = (select public.my_couple_id()) and (says is null or not public.is_partner(says)))
  with check (couple_id = (select public.my_couple_id()) and (says is null or says = (select auth.uid()) or public.is_partner(says)));
drop policy if exists "dot lines delete" on public.dot_lines;
create policy "dot lines delete" on public.dot_lines for delete to authenticated
  using (couple_id = (select public.my_couple_id()) and (says is null or not public.is_partner(says)));
-- 글과 말할 캐릭터만 바꿀 수 있어요
grant update (text, says) on public.dot_lines to authenticated;
commit;
