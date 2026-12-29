import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as nodeModule from "node:module";
import { test } from "node:test";
import { backupHtml, backupPhotos, type Backup } from "../src/lib/backup.ts";
import { canAsk, cleanNeeds, sleepLabel, sleepState } from "../src/lib/mood.ts";
import { buildReview } from "../src/lib/cycle.ts";
import { bodyNow, buildBodyReview, cleanPatch, didOptions, emptyDay, mergeBody, sleepText } from "../src/lib/body.ts";
import { formatDayY, prayerDay, shiftDay, timeAgo } from "../src/lib/time.ts";
import { PUSH_KINDS } from "../src/lib/push-kinds.ts";
import { WISH_FORM_KEYS, cleanTabs, kindsWith, mergeTabs, wishMeta, type WishKindRow } from "../src/lib/wish.ts";
import { buildVisit, visitRanges } from "../src/lib/checkup.ts";
import { RELEASES, releasesFor } from "../src/lib/updates.ts";
import { unseenReleases } from "../src/lib/updates-seen.ts";
import { dropKept, readKept, writeKept } from "../src/lib/kept-text.ts";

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

test("지난해 날짜에는 연도를 붙여요", () => {
  const now = new Date("2027-01-01T00:30:00+09:00");
  assert.equal(formatDayY("2026-12-31", now), "2026년 12월 31일 (목)");
  assert.equal(formatDayY("2027-01-01", now), "1월 1일 (금)");
  assert.equal(formatDayY("2027-01-03", new Date("2026-12-30T12:00:00+09:00")), "1월 3일 (일)");
  assert.equal(timeAgo("2026-12-20T12:00:00+09:00", now), "2026년 12월 20일");
});

test("쓰던 글은 이 기기에 2주만 보관해요", () => {
  const box: Record<string, string> = {};
  const store = Object.defineProperties(box, {
    getItem: { value: (k: string) => box[k] ?? null },
    setItem: { value: (k: string, v: string) => void (box[k] = v) },
    removeItem: { value: (k: string) => void delete box[k] },
  });
  Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
  const day = 86400000;
  writeKept("comment:1", "쓰던 댓글", 0);
  assert.equal(readKept("comment:1", 13 * day), "쓰던 댓글");
  assert.equal(readKept("comment:1", 15 * day), null);
  box["diary-backup:1"] = "다른 글";
  writeKept("answer:1", "답", 15 * day);
  assert.deepEqual(Object.keys(box).sort(), ["diary-backup:1", "kept:answer:1"]);
  dropKept("answer:1");
  assert.equal(readKept("answer:1", 15 * day), null);
});

test("업데이트 소식은 새것이 위에 있고 번호가 하나씩 이어져요", () => {
  RELEASES.forEach((r, i) => {
    assert.equal(r.no, RELEASES.length - i, r.title);
    if (i) assert.ok(r.date <= RELEASES[i - 1].date, r.title);
    assert.ok(r.items.length > 0, r.title);
  });
});

test("업데이트 팝업은 안 본 소식만, 처음 보는 기기에서는 요즘 것만 보여요", () => {
  const list = [
    { no: 3, date: "2027-01-01" },
    { no: 2, date: "2026-12-30" },
    { no: 1, date: "2026-12-29" },
  ];
  assert.deepEqual(unseenReleases(list, null), list.slice(0, 2));
  assert.deepEqual(unseenReleases(list, 1), list.slice(0, 2));
  assert.deepEqual(unseenReleases([], null), []);
  assert.deepEqual(unseenReleases(list, 3), []);
});

test("도트 친구가 없는 사람에게는 도트 친구 소식이 안 보여요", () => {
  assert.ok(releasesFor(false).every((r) => r.items.every((i) => !i.dot)));
  assert.ok(releasesFor(true).some((r) => r.items.some((i) => i.dot)));
});

test("알림 종류마다 그림이 있고, 맨 위 아이콘은 투명한 곳이 있어요", () => {
  const icon = (name: string) => new URL(`../public/icons/${name}.png`, import.meta.url);
  for (const k of [...PUSH_KINDS.map((x) => x.key), "etc"]) assert.ok(existsSync(icon(`push-${k}`)), k);
  // PNG 머리글의 색 종류 6 = 투명도가 있는 색 (불투명하면 휴대폰에서 네모로 보여요)
  assert.equal(readFileSync(icon("badge-96"))[25], 6);
});

// special.ts는 "@/lib/..."를 불러와서, 검사할 때만 그 주소를 풀어 줘요
type Resolve = (name: string, context: unknown, next: (name: string, context: unknown) => unknown) => unknown;
const { registerHooks } = nodeModule as unknown as { registerHooks: (hooks: { resolve: Resolve }) => void };
registerHooks({
  resolve: (name, context, next) => next(name.startsWith("@/") ? new URL(`../src/${name.slice(2)}.ts`, import.meta.url).href : name, context),
});
const { isBirthday, upcomingSpecialDays } = await import("../src/lib/special.ts");

test("다가오는 생일과 특별한 날은 가장 가까운 한 번씩 날짜순으로 나와요", () => {
  const days = upcomingSpecialDays("2026-12-29", { partnerName: "상대", myBirthday: "1990-12-28", partnerBirthday: "02-14" });
  assert.deepEqual(
    days.map((d) => `${d.label} ${d.date} ${d.dLeft}`),
    [
      "새해 2027-01-01 3",
      "설날 2027-02-07 40",
      "상대 생일 2027-02-14 47",
      "발렌타인데이 2027-02-14 47",
      "화이트데이 2027-03-14 75",
      "부활절 2027-03-28 89",
      "추석 2027-09-15 260",
      "할로윈 2027-10-31 306",
      "빼빼로데이 2027-11-11 317",
      "추수감사절 2027-11-21 327",
      "크리스마스 2027-12-25 361",
      "내 생일 2027-12-28 364",
    ],
  );
  const eve = upcomingSpecialDays("2026-12-25", { partnerName: null, partnerBirthday: "12-25" });
  assert.deepEqual([eve[0].label, eve[0].dLeft, eve.some((d) => d.birthday)], ["크리스마스", 0, false]);
});

test("2월 29일생은 평년에 2월 28일이 생일이에요", () => {
  const on = (today: string) => upcomingSpecialDays(today, { partnerName: null, myBirthday: "2000-02-29" }).find((d) => d.birthday)?.date;
  assert.equal(on("2027-01-10"), "2027-02-28");
  assert.equal(on("2027-03-01"), "2028-02-29");
  assert.ok(isBirthday("02-29", "2027-02-28") && !isBirthday("02-29", "2028-02-28"));
});

test("위시 분류의 형식대로 칸과 표시가 달라져요", () => {
  const custom = WISH_FORM_KEYS.map((form): WishKindRow => ({ key: `c_${form.padEnd(8, "0")}`, label: form, emoji: "⭐", form }));
  assert.deepEqual(kindsWith(custom, (m) => m.record), ["place", "food", "c_todo0000", "c_place000", "c_food0000", "c_watch000", "c_buy00000"]);
  assert.deepEqual(kindsWith(custom, (m) => m.area), ["place", "food", "c_place000", "c_food0000"]);
  assert.deepEqual(kindsWith(custom, (m) => m.price), ["gift", "c_buy00000"]);
  // ♥는 전처럼 선물과 좋아하는 것에는 없어요
  assert.deepEqual(kindsWith([], (m) => !!m.want), ["place", "food"]);
  assert.equal(wishMeta("c_none00000", custom), null);
  const tabs = mergeTabs(cleanTabs([{ key: "c_check000", hidden: true }]), custom);
  assert.deepEqual(tabs[0], { key: "c_check000", label: "check", emoji: "⭐", hidden: true, form: "check" });
  assert.equal(tabs.find((t) => t.key === "place")?.form, undefined);
});

test("돌아보기는 적은 것만 세고, 빠진 기록으로 보이는 긴 간격은 평균에서 빼요", () => {
  const log = (day: string, symptoms: string[], pain: number | null = null) => ({ day, symptoms, pain, flow: null });
  const r = buildReview(
    {
      usual_period: 5,
      periods: [
        { start_on: "2025-01-01", end_on: "2025-01-05" }, // 고른 기간보다 앞
        { start_on: "2025-04-01", end_on: "2025-04-04" },
        { start_on: "2025-04-29", end_on: null },
        { start_on: "2025-05-31", end_on: "2025-06-05" },
        { start_on: "2025-08-20", end_on: "2025-08-24" }, // 81일 만
      ],
      logs: [
        log("2025-01-02", ["머리"], 3), // 기간 밖
        log("2025-04-01", ["머리", "배"], 2),
        log("2025-05-03", ["머리"]), // 종료일을 안 적은 월경의 5일째
        log("2025-05-24", ["머리"], 1), // 7일 전
        log("2025-05-23", ["머리"], 0), // 8일 전
        log("2025-05-22", []), // 몸 상태를 안 적은 날 (기분이나 메모만)
      ],
    },
    "2025-03-01",
    "2025-08-30",
  );
  assert.deepEqual(r.cycle, { mean: 30, min: 28, max: 32, count: 2 });
  assert.deepEqual(r.period, { mean: 5, min: 4, max: 6, count: 3 });
  assert.deepEqual(r.cycles.map((c) => [c.start, c.length, c.counted]), [
    ["2025-08-20", null, false],
    ["2025-05-31", 81, false],
    ["2025-04-29", 32, true],
    ["2025-04-01", 28, true],
  ]);
  assert.equal(r.lastStart, "2025-08-20");
  assert.equal(r.loggedDays, 4);
  assert.deepEqual(r.symptoms, [
    { name: "두통", days: 4, period: 2, before: 1, other: 1 },
    { name: "아랫배 통증", days: 1, period: 1, before: 0, other: 0 },
  ]);
  assert.equal(r.badPain.days, 1);
  assert.deepEqual(r.pains, [1, 1, 1, 0]);
  const none = buildReview({ usual_period: 5, periods: [], logs: [] }, "2025-03-01", "2025-08-30");
  assert.deepEqual([none.cycle, none.period, none.lastStart, none.loggedDays], [null, null, null, 0]);
});

test("컨디션을 적을 때: 새벽 4시까지는 전날 저녁이에요", () => {
  const at = (t: string) => bodyNow(new Date(`2026-12-30T${t}:00+09:00`));
  assert.deepEqual(at("03:59"), { day: "2026-12-29", slot: "pm" });
  assert.deepEqual(at("04:00"), { day: "2026-12-30", slot: "am" });
  assert.deepEqual(at("11:00"), { day: "2026-12-30", slot: "noon" });
  assert.deepEqual(at("17:00"), { day: "2026-12-30", slot: "pm" });
  assert.deepEqual([sleepText(420), sleepText(390), sleepText(50), sleepText(0)], ["7시간", "6시간 30분", "50분", "0시간"]);
});

test("컨디션은 정해진 칸과 값만 저장해요", () => {
  assert.deepEqual(cleanPatch({ am_body: 2, noon_belly: 3, water: null, sleep_min: 430 }), { am_body: 2, noon_belly: 3, water: null, sleep_min: 430 });
  assert.deepEqual(cleanPatch({ pm_symptoms: ["멍함", "이상한 것", "어지러움"] }), { pm_symptoms: ["어지러움", "멍함"] });
  for (const bad of [null, {}, { am_body: 3 }, { am_heart: 1.5 }, { user_id: "x" }, { sleep_min: 1441 }, { am_symptoms: "멍함" }, { constructor: 1 }]) assert.equal(cleanPatch(bad), null);
});

test("컨디션 돌아보기: 적은 것만 세고, 힘든 날과 다른 날을 나눠요", () => {
  const days = [
    { ...emptyDay("2027-03-01"), am_body: 2, am_heart: 1, am_symptoms: ["머리"], noon_belly: 2, sleep_min: 300, water: 0 },
    { ...emptyDay("2027-03-02"), am_body: 0, pm_body: 1, pm_symptoms: ["머리"], sleep_min: 420, water: 1 },
    { ...emptyDay("2027-03-03"), sleep_min: 100, water: 0 }, // 때마다 적은 것이 없으면 견주지 않아요
    { ...emptyDay("2027-01-01"), am_body: 2 }, // 기간 밖
  ];
  const r = buildBodyReview({ days, periods: [{ start_on: "2027-03-02", end_on: null }], periodLength: 5 }, "2027-02-01", "2027-03-04");
  assert.equal(r.days, 2);
  assert.deepEqual(r.hard, [{ days: 1, of: 2 }, { days: 0, of: 0 }, { days: 1, of: 1 }]);
  assert.deepEqual(r.symptoms.find((s) => s.name === "두통")?.counts, [1, 0, 1]);
  assert.deepEqual(r.symptoms.find((s) => s.name === "더부룩함")?.counts, [0, 1, 0]);
  assert.deepEqual(r.symptoms.find((s) => s.name === "두근거림")?.counts, [1, 0, 0]);
  assert.deepEqual(r.sleep, { bad: 300, other: 420 });
  assert.deepEqual(r.factors, [{ label: "물을 적게 마셨어요", bad: { days: 1, of: 1 }, other: { days: 0, of: 1 } }]);
  assert.deepEqual(r.strip.slice(-3).map((d) => [d.period, ...d.levels]), [[true, 0, null, 1], [true, null, null, null], [true, null, null, null]]);

  // 한 일과 그다음 날: 두 번부터 나오고, 다음 날을 안 적었으면 세지 않아요
  const busy = [
    { ...emptyDay("2027-03-01"), busy: 2, did: ["일", "약속"], pm_body: 1 },
    { ...emptyDay("2027-03-02"), busy: 0, did: ["푹 쉬기"], am_body: 2 },
    { ...emptyDay("2027-03-03"), busy: 2, did: ["일", "약속"], am_body: 0 },
  ];
  const both = { same: { days: 0, of: 2 }, next: { days: 1, of: 1 } };
  assert.deepEqual(buildBodyReview({ days: busy, periods: [], periodLength: 5 }, "2027-02-01", "2027-03-04").plans, [
    { label: "빡빡했던 날", ...both }, { label: "일", ...both }, { label: "약속", ...both }, { label: "일 + 약속", ...both },
  ]);
  assert.deepEqual(r.plans, []);

  // 하루 기록과 합칠 때 같은 날의 같은 증상은 한 번만
  const logs = mergeBody([{ day: "2027-03-01", flow: 2, pain: 1, symptoms: ["머리"] }], days);
  const all = buildReview({ usual_period: 5, periods: [], logs }, "2027-02-01", "2027-03-04");
  assert.equal(all.loggedDays, 2);
  assert.equal(all.symptoms.find((s) => s.name === "두통")?.days, 2);
});

test("한 일은 같은 요일에 자주 누른 것부터 나오고, 그날 누른 것으로는 자리가 바뀌지 않아요", () => {
  const did = (day: string, ...names: string[]) => ({ day, did: names });
  const days = [did("2027-03-07", "산책"), did("2027-03-08", "일"), did("2027-03-09", "일", "운동"), did("2027-03-14", "외출"), did("2026-10-04", "옛것")];
  assert.deepEqual(didOptions(days, "2027-03-14").slice(0, 3), ["산책", "일", "운동"]);
  assert.equal(didOptions(days, "2027-03-15")[0], "일");
  assert.ok(!didOptions(days, "2027-03-14").includes("옛것"));
  assert.deepEqual(cleanPatch({ did: [" 산책  하기 ", "산책 하기", "", "가".repeat(30)] }), { did: ["산책 하기", "가".repeat(12)] });
  assert.equal(cleanPatch({ did: [1] }), null);
});

test("진료 때 보여 주기: 지난 진료부터 오늘까지를 지난번과 견줘요", () => {
  const today = "2027-03-18";
  assert.deepEqual(visitRanges([], today), { now: { from: "2027-02-19", to: today }, before: { from: "2027-01-22", to: "2027-02-18" } });
  assert.deepEqual(visitRanges([{ day: "2027-03-10" }], today).before, { from: "2027-03-01", to: "2027-03-09" });
  const ranges = visitRanges([{ day: "2027-03-10" }, { day: "2027-02-10" }], today);
  assert.deepEqual(ranges, { now: { from: "2027-03-10", to: today }, before: { from: "2027-02-10", to: "2027-03-09" } });
  assert.equal(visitRanges([{ day: "2026-01-01" }], today).now.from, "2026-09-20");
  const days = [
    { ...emptyDay("2027-03-09"), am_body: 2, sleep_min: 300 },
    { ...emptyDay("2027-03-10"), am_body: 2, pm_body: 2, am_symptoms: ["머리"], pm_symptoms: ["머리"], sleep_min: 420 },
    { ...emptyDay("2027-03-12"), noon_body: 1, noon_heart: 1 },
  ];
  const s = buildVisit({ days, logs: [], periods: [{ start_on: "2027-03-10", end_on: null }], periodLength: 5 }, ranges);
  assert.deepEqual([s.recorded, s.hard, s.overlap, s.sleep, s.slots, s.days.length], [2, 1, 1, 420, [1, 1, 1], 9]);
  assert.deepEqual(s.symptoms, [{ name: "두통", days: 1, before: 0 }, { name: "두근거림", days: 1, before: 0 }]);
  assert.deepEqual([s.before?.hard, s.before?.sleep], [1, 300]);
  assert.equal(buildVisit({ days: days.slice(1), logs: [], periods: [], periodLength: 5 }, ranges).before, null);
});
