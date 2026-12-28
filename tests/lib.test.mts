import assert from "node:assert/strict";
import { test } from "node:test";
import { backupHtml, backupPhotos, type Backup } from "../src/lib/backup.ts";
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
