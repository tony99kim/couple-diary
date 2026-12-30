// 비공개가 지켜지는지: supabase/schema.sql을 그대로 실행한 진짜 Postgres에서, 로그인한 사람이 되어 읽고 써 봐요.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const file = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const [ME, PARTNER, OTHER] = ["1", "2", "3"].map((n) => `${n.repeat(8)}-${n.repeat(4)}-4${n.repeat(3)}-8${n.repeat(3)}-${n.repeat(12)}`);
const db = new PGlite();

/** 그 사람으로 로그인해서 실행해요. 바꾼 것은 되돌려서 검사끼리 섞이지 않아요. */
async function as<T = Record<string, unknown>>(uid: string | null, ...steps: string[]): Promise<T[]> {
  await db.exec("begin");
  try {
    await db.query("select set_config('test.uid', $1, true)", [uid ?? ""]);
    await db.exec(`set local role ${uid ? "authenticated" : "anon"}`);
    let rows: T[] = [];
    for (const sql of steps) rows = (await db.query<T>(sql)).rows;
    return rows;
  } finally {
    await db.exec("rollback");
  }
}
const titles = async (uid: string) => (await as<{ content: string }>(uid, "select content from diaries order by content")).map((d) => d.content);

before(async () => {
  await db.exec(file("./supabase-stub.sql"));
  await db.exec(file("../supabase/schema.sql"));
  await db.exec(`
    update app_config set signup_limit = null;
    insert into auth.users (id, email) values ('${ME}', 'me@example.test'), ('${PARTNER}', 'partner@example.test'), ('${OTHER}', 'other@example.test');
    update profiles set couple_id = (select couple_id from profiles where id = '${ME}') where id = '${PARTNER}';
    insert into diaries (author_id, couple_id, content, is_private, is_draft, photos)
      select '${ME}', couple_id, v.content, v.is_private, v.is_draft, array['${ME}/' || v.content || '.webp'] from profiles,
        (values ('함께', false, false), ('비밀', true, false), ('초안', false, true)) as v(content, is_private, is_draft) where id = '${ME}';
    insert into storage.objects (bucket_id, name) values ('photos', '${ME}/함께.webp'), ('photos', '${ME}/비밀.webp'), ('photos', '${ME}/thumb/비밀.webp');
    insert into partner_notes (author_id, kind, content, shown_to, shown_at) values
      ('${ME}', 'like', '보여준 노트', '${PARTNER}', now()), ('${ME}', 'like', '숨긴 노트', null, null);
    insert into answers (user_id, couple_id, content, question_date) select id, couple_id, '내 답', '2026-12-20' from profiles where id = '${ME}';
    insert into prayers (author_id, couple_id, content, for_date) select id, couple_id, '기도', '2026-12-20' from profiles where id = '${ME}';
    insert into wishes (id, author_id, couple_id, kind, title) select '${PARTNER}', '${PARTNER}', couple_id, 'gift', '선물' from profiles where id = '${PARTNER}';
    insert into gift_reservations (wish_id, user_id) values ('${PARTNER}', '${ME}');
    insert into talks (author_id, couple_id, title) select id, couple_id, '말해줄 얘기' from profiles where id = '${ME}';
    insert into dot_friends (user_id, sheet, skin) values ('${ME}', '[]', 'x'), ('${PARTNER}', '[]', 'x');
    insert into dot_lines (author_id, couple_id, text) select id, couple_id, '유행어' from profiles where id = '${ME}';
    insert into cycle_settings (user_id) values ('${ME}');
    insert into cycle_periods (user_id, start_on) values ('${ME}', '2026-12-01');
    insert into cycle_visits (user_id, day, meds) values ('${ME}', '2026-12-01', '비밀약');
    insert into cycle_days (user_id, day, am_body, am_symptoms, sleep_min, water, busy, did) values ('${ME}', current_date, 2, '{어지러움}', 390, 0, 2, '{비밀약속}');
  `);
});

test("나만 보기 일기와 초안은 상대에게 안 보여요", async () => {
  assert.deepEqual(await titles(ME), ["비밀", "초안", "함께"]);
  assert.deepEqual(await titles(PARTNER), ["함께"]);
});

test("나만 보기 일기의 사진은 상대가 열 수 없어요 (작은 미리보기도)", async () => {
  const photos = async (uid: string) => (await as<{ name: string }>(uid, "select name from storage.objects order by name")).map((o) => o.name);
  assert.equal((await photos(ME)).length, 3);
  assert.deepEqual(await photos(PARTNER), [`${ME}/함께.webp`]);
});

test("상대는 내 일기를 바꾸거나 지울 수 없어요", async () => {
  assert.equal((await as(PARTNER, "update diaries set content = '바뀜' returning id")).length, 0);
  assert.equal((await as(PARTNER, "delete from diaries returning id")).length, 0);
});

test("노트는 보여준 것만, 정해진 길로만 상대에게 보여요", async () => {
  assert.equal((await as(ME, "select id from partner_notes")).length, 2);
  assert.equal((await as(PARTNER, "select id from partner_notes")).length, 0);
  const received = JSON.stringify(await as(PARTNER, "select * from received_notes()"));
  assert.match(received, /보여준 노트/);
  assert.doesNotMatch(received, /숨긴 노트/);
});

test("오늘의 질문은 내가 답해야 상대의 답이 보여요", async () => {
  assert.equal((await as(PARTNER, "select id from answers")).length, 0);
  const seen = await as(PARTNER, "insert into answers (content, question_date) values ('상대 답', '2026-12-20')", "select id from answers");
  assert.equal(seen.length, 2);
});

test("몰래 찜한 선물은 받을 사람에게 안 보여요", async () => {
  assert.equal((await as(ME, "select * from gift_reservations")).length, 1);
  assert.equal((await as(PARTNER, "select * from gift_reservations")).length, 0);
});

test("챙김 달력 기록은 상대가 직접 읽을 수 없어요", async () => {
  for (const table of ["cycle_settings", "cycle_periods", "cycle_logs", "cycle_days", "cycle_visits"]) assert.equal((await as(PARTNER, `select * from ${table}`)).length, 0, table);
  assert.equal((await as(ME, "select * from cycle_periods")).length, 1);
});

test("컨디션은 켜야만 상대에게 보이고, 잠과 물 같은 하루 기록은 켜도 안 보여요", async () => {
  const seen = async (set: string) =>
    (await as<{ p: Record<string, unknown> | null }>(ME, `update cycle_settings set ${set}`, `select set_config('test.uid', '${PARTNER}', true)`, "select partner_cycle() as p"))[0].p;
  assert.equal(await seen("share_dates = false"), null);
  // 통증과 증상만 보여 주던 사람의 컨디션은 저절로 나가지 않아요
  assert.deepEqual([(await seen("share_symptoms = true"))?.body, (await seen("share_symptoms = true"))?.days], [false, []]);
  const on = await seen("share_body = true");
  assert.match(JSON.stringify(on?.days), /어지러움/);
  assert.doesNotMatch(JSON.stringify(on), /sleep|390|water|caffeine|stress|heat|busy|did|비밀약/);
  assert.deepEqual(on?.periods, []);
});

test("컨디션은 새 내용에 동의한 사람만 적을 수 있고, 모두 삭제하면 같이 지워져요", async () => {
  const add = "insert into cycle_days (day, pm_body) values ('2026-12-02', 1) on conflict (user_id, day) do update set pm_body = excluded.pm_body returning day";
  await assert.rejects(as(ME, add));
  await assert.rejects(as(ME, "select agree_cycle('2026-12-28')", add));
  assert.equal((await as(ME, "select agree_cycle('2026-12-30')", add)).length, 1);
  await assert.rejects(as(PARTNER, "select agree_cycle('2026-12-30')", `insert into cycle_days (user_id, day) values ('${ME}', '2026-12-03')`));
  assert.equal((await as(ME, "select clear_my_cycle()", "select day from cycle_days union all select day from cycle_visits")).length, 0);
});

test("진료 때 말할 것은 새 내용에 동의한 사람만 적고, 다음 진료 줄은 하나뿐이에요", async () => {
  const add = "insert into cycle_visits (day, asks) values (null, '물어볼 것') on conflict (user_id, day) do update set asks = excluded.asks returning day";
  await assert.rejects(as(ME, "select agree_cycle('2026-12-30')", add));
  assert.equal((await as(ME, "select agree_cycle('2026-12-30-2')", add, add, "select * from cycle_visits where day is null")).length, 1);
  await assert.rejects(as(PARTNER, "select agree_cycle('2026-12-30-2')", `insert into cycle_visits (user_id, day) values ('${ME}', '2026-12-05')`));
});

test("이따 말해줄게: 상대는 궁금해·들었어만 누르고, 제목은 못 바꾸고 못 지워요", async () => {
  assert.equal((await as(PARTNER, "update talks set wanted_at = now(), heard_at = now() returning id")).length, 1);
  await assert.rejects(as(PARTNER, "update talks set title = '바뀜'"), /permission denied/);
  assert.equal((await as(PARTNER, "delete from talks returning id")).length, 0);
  assert.equal((await as(ME, "delete from talks returning id")).length, 1);
  assert.equal((await as(OTHER, "update talks set heard_at = now() returning id")).length, 0);
});

test("캐릭터 유행어는 우리 둘만 더하고 지우고, 캐릭터가 없는 사람은 못 더해요", async () => {
  const add = (says: string) => `insert into dot_lines (text, says) values ('또 말해', ${says}) returning id`;
  assert.equal((await as(PARTNER, add(`'${ME}'`))).length, 1);
  await assert.rejects(as(ME, add(`'${OTHER}'`)), /row-level security/);
  await assert.rejects(as(OTHER, add("null")), /row-level security/);
  assert.equal((await as(OTHER, "delete from dot_lines returning id")).length, 0);
  assert.equal((await as(PARTNER, "delete from dot_lines returning id")).length, 1);
  // "둘 다"와 내 캐릭터 것만 수정하고 지워요. 상대만 하는 말은 상대만
  const seed = `insert into dot_lines (text, says) values ('둘 다', null), ('내 것', '${ME}'), ('상대 것', '${PARTNER}')`;
  const texts = async (sql: string, uid = ME) => (await as<{ text: string }>(ME, "delete from dot_lines", seed, `select set_config('test.uid', '${uid}', true)`, sql)).map((r) => r.text).sort();
  assert.deepEqual(await texts("update dot_lines set text = text returning text"), ["내 것", "둘 다"]);
  assert.deepEqual(await texts("update dot_lines set text = text returning text", PARTNER), ["둘 다", "상대 것"]);
  assert.deepEqual(await texts("update dot_lines set text = 'x' returning text", OTHER), []);
  assert.deepEqual(await texts("delete from dot_lines returning text"), ["내 것", "둘 다"]);
  await assert.rejects(texts(`update dot_lines set says = '${OTHER}' where text = '둘 다'`), /row-level security/);
  await assert.rejects(texts(`update dot_lines set author_id = '${PARTNER}'`), /permission denied/);
});

test("오늘 어때?는 연결된 상대에게만 물어볼 수 있어요", async () => {
  assert.equal((await as(ME, `insert into mood_pings (to_id, kind) values ('${PARTNER}', 'ask') returning id`)).length, 1);
  await assert.rejects(as(OTHER, `insert into mood_pings (to_id, kind) values ('${ME}', 'ask')`), /row-level security/);
});

const TABLES = ["diaries", "comments", "prayers", "answers", "wishes", "plans", "partner_notes", "mood_logs", "mood_pings", "reactions", "notices", "gift_reservations", "cycle_periods", "cycle_days", "cycle_visits", "talks", "dot_lines"];

test("다른 커플에게는 아무것도 안 보여요", async () => {
  assert.equal((await as(PARTNER, "select id from prayers")).length, 1);
  for (const table of TABLES) assert.equal((await as(OTHER, `select * from ${table}`)).length, 0, table);
  assert.equal((await as(OTHER, "select id from profiles")).length, 1);
  assert.equal((await as(OTHER, "select id from storage.objects")).length, 0);
});

test("로그인하지 않으면 아무것도 읽을 수 없어요", async () => {
  // 권한이 없다고 막히거나 빈 결과여야 해요
  for (const table of [...TABLES, "profiles"]) assert.equal((await as(null, `select * from ${table}`).catch(() => [])).length, 0, table);
});

test("새 표를 만들 때 접근 규칙(RLS)을 빠뜨리지 않아요", async () => {
  const { rows } = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity");
  assert.deepEqual(rows, []);
});

test("위시 분류의 형식은 우리 둘만 바꾸고, 정해진 형식만 돼요", async () => {
  const add = "insert into wish_kinds (key, label, emoji) values ('c_abcdefgh', '영화', '🎬')";
  const set = (form: string) => `update wish_kinds set form = '${form}' where key = 'c_abcdefgh' returning form`;
  assert.deepEqual(await as(ME, add, "select form from wish_kinds"), [{ form: "todo" }]);
  assert.deepEqual(await as(ME, add, set("watch")), [{ form: "watch" }]);
  await assert.rejects(as(ME, add, set("gift")));
  assert.deepEqual(await as(ME, add, `select set_config('test.uid', '${PARTNER}', true)`, set("buy")), [{ form: "buy" }]);
  assert.deepEqual(await as(ME, add, `select set_config('test.uid', '${OTHER}', true)`, set("buy")), []);
});

test("위시 순서는 우리 둘 다 바꾸고, 다른 커플은 못 바꿔요", async () => {
  const [a, b] = [PARTNER, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"];
  const add = `insert into wishes (id, author_id, couple_id, kind, title) select '${b}', id, couple_id, 'gift', '나중' from profiles where id = '${ME}'`;
  const order = "select id from wishes where kind = 'gift' order by sort desc";
  const ids = async (...steps: string[]) => (await as<{ id: string }>(ME, add, ...steps, order)).map((w) => w.id);
  assert.deepEqual(await ids(), [b, a]);
  assert.deepEqual(await ids(`select reorder_wishes(array['${a}', '${b}']::uuid[])`), [a, b]);
  const sort = async () => (await db.query<{ sort: number }>(`select sort from wishes where id = '${a}'`)).rows[0].sort;
  const before = await sort();
  await db.exec(`begin; select set_config('test.uid', '${OTHER}', true); set local role authenticated; update wishes set sort = 1; select reorder_wishes(array['${a}']::uuid[]); commit;`);
  assert.equal(await sort(), before);
});
