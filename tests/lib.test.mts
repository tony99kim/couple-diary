import assert from "node:assert/strict";
import { test } from "node:test";
import { backupHtml, backupPhotos, type Backup } from "../src/lib/backup.ts";
import { canAsk, cleanNeeds, sleepLabel, sleepState } from "../src/lib/mood.ts";
import { prayerDay, shiftDay } from "../src/lib/time.ts";

test("새벽 4시까지 쓴 기도는 전날의 기도예요", () => {
  assert.equal(prayerDay(new Date("2026-12-29T23:59:00+09:00")), "2026-12-29");
  assert.equal(prayerDay(new Date("2026-12-30T00:30:00+09:00")), "2026-12-29");
  assert.equal(prayerDay(new Date("2026-12-30T03:59:59+09:00")), "2026-12-29");
  assert.equal(prayerDay(new Date("2026-12-30T04:00:00+09:00")), "2026-12-30");
  assert.equal(prayerDay(new Date("2027-01-01T01:00:00+09:00")), "2026-12-31");
  assert.equal(shiftDay("2027-01-01", -1), "2026-12-31");
});

const backup: Backup = {
  made: "2026-12-29",
  diaries: [{ date: "2026-12-29", by: "나", title: "<script>alert(1)</script>", content: "하루 & 밤", only_me: true, photos: ["u/a.webp"], comments: [] }],
  prayers: [],
  answers: [],
  wishes: [{ kind: "가고 싶은 곳", title: "카페", by: "나", memo: null, url: "javascript:alert(1)", area: null, done: true, visited_on: null, rating: 3, review: null, photos: ["u/a.webp", "u/b.webp"] }],
  plans: [],
  notes: [],
};

test("내려받은 기록에서 적은 글이 코드로 실행되지 않아요", () => {
  const html = backupHtml(backup);
  assert.doesNotMatch(html, /<script/);
  assert.doesNotMatch(html, /href="javascript/);
  assert.match(html, /나만 보기/);
  assert.match(html, /src="사진\/a\.webp"/);
});

test("같은 사진은 한 번만 담아요", () => assert.deepEqual(backupPhotos(backup), ["u/a.webp", "u/b.webp"]));

test("잘 시간은 마음을 남긴 뒤 처음 오는 그 시각이고, 3시간 뒤에 사라져요", () => {
  const at = (iso: string) => Date.parse(`${iso}:00+09:00`);
  const state = (need: string, saved: string, now: string) => sleepState(need, new Date(at(saved)).toISOString(), at(now))?.phase ?? null;
  assert.equal(state("slow,sleep2300", "2026-12-29T14:00", "2026-12-29T22:59"), "before");
  assert.equal(state("sleep2300", "2026-12-29T14:00", "2026-12-29T23:00"), "now");
  assert.equal(state("sleep2300", "2026-12-29T14:00", "2026-12-30T02:00"), null);
  // 자정을 넘기는 시각
  assert.equal(state("sleep0030", "2026-12-29T22:00", "2026-12-30T00:29"), "before");
  assert.equal(state("sleep0030", "2026-12-29T22:00", "2026-12-30T00:31"), "now");
  // 막 지난 시각을 고르면 내일이 아니라 지금
  assert.equal(state("sleep2300", "2026-12-29T23:05", "2026-12-29T23:06"), "now");
  assert.equal(state("sleep9999", "2026-12-29T23:05", "2026-12-29T23:06"), null);
  assert.equal(sleepLabel("0030"), "12시 30분");
  assert.equal(cleanNeeds("sleep2300,slow,이상한값,comfort"), "comfort,slow,sleep2300");
});

test("혼자 있고 싶거나 방금 답했거나 잘 시간이면 물어보기 버튼이 없어요", () => {
  const now = Date.parse("2026-12-29T23:10:00+09:00");
  const ago = (h: number) => new Date(now - h * 3600000).toISOString();
  const ask = (mood_need: string | null, h: number) => canAsk({ mood_need, mood_updated_at: ago(h) }, now);
  assert.equal(ask(null, 0.5), false);
  assert.equal(ask(null, 2), true);
  assert.equal(ask("alone", 2), false);
  assert.equal(ask("alone", 7), true);
  assert.equal(ask("sleep2300", 5), false);
  assert.equal(ask("sleep2330", 5), true);
});
