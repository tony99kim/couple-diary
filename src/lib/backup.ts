/** 기록 내려받기: 받은 기록을 인터넷 없이 여는 화면(기록.html) 하나로 만들어요. 서버와 화면이 같이 쓰는 모양이에요. */
export type Backup = {
  made: string;
  diaries: { date: string; by: string; title: string | null; content: string; only_me: boolean; photos: string[]; comments: { by: string; at: string; content: string }[] }[];
  prayers: { date: string; by: string; content: string }[];
  answers: { date: string; question: string; by: string; content: string }[];
  wishes: { kind: string; title: string; by: string; memo: string | null; url: string | null; area: string | null; done: boolean; visited_on: string | null; rating: number | null; review: string | null; photos: string[] }[];
  plans: { title: string; date: string | null; text: string }[];
  /** 내가 상대에 대해 적은 노트 (고른 때만) */
  notes: { kind: string; label: string | null; content: string }[];
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** 저장소 경로 "uid/abc.webp" → 압축 파일 안의 "사진/abc.webp" */
export const backupPhotoName = (path: string) => `사진/${path.split("/").pop()}`;
export const backupPhotos = (b: Backup) => [...new Set([...b.diaries, ...b.wishes].flatMap((x) => x.photos))];

export function backupHtml(b: Backup): string {
  const p = (text: string | null) => (text ? `<p>${esc(text)}</p>` : "");
  const pics = (list: string[]) => (list.length ? `<div class="pics">${list.map((x) => `<img loading="lazy" src="${esc(backupPhotoName(x))}" alt="">`).join("")}</div>` : "");
  const item = (head: string, title: string | null, body: string) => `<article><small>${esc(head)}</small>${title ? `<h3>${esc(title)}</h3>` : ""}${body}</article>`;
  const parts: [string, string[]][] = [
    ["일기", b.diaries.map((d) => item([d.date, d.by, d.only_me && "나만 보기"].filter(Boolean).join(" · "), d.title, p(d.content) + pics(d.photos) + d.comments.map((c) => `<blockquote><small>${esc(`${c.by} · ${c.at}`)}</small>${p(c.content)}</blockquote>`).join("")))],
    ["기도", b.prayers.map((x) => item(`${x.date} · ${x.by}`, null, p(x.content)))],
    ["오늘의 질문", b.answers.map((x) => item(`${x.date} · ${x.by}`, x.question, p(x.content)))],
    [
      "위시와 추억",
      b.wishes.map((w) =>
        item([w.kind, w.by, w.area, w.visited_on ?? (w.done && "완료")].filter(Boolean).join(" · "), w.title, p(w.memo) + (w.url ? `<p><a href="${esc(/^https?:\/\//i.test(w.url) ? w.url : "#")}">${esc(w.url)}</a></p>` : "") + p([w.rating && "★".repeat(w.rating), w.review].filter(Boolean).join(" ")) + pics(w.photos)),
      ),
    ],
    ["일정", b.plans.map((x) => item(x.date ?? "날짜 미정", x.title, p(x.text)))],
    ["내 노트", b.notes.map((n) => item([n.kind, n.label].filter(Boolean).join(" · "), null, p(n.content)))],
  ];
  const shown = parts.map(([name, list], i) => ({ id: `s${i}`, name, list })).filter((s) => s.list.length > 0);
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>오늘의 우리 기록</title>
<style>body{max-width:680px;margin:0 auto;padding:24px 20px;font:16px/1.7 sans-serif;color:#3a2e2c;background:#fff6f3;word-break:keep-all;overflow-wrap:anywhere}article{background:#fff;border-radius:20px;padding:16px 20px;margin:12px 0}h3{margin:4px 0}p{margin:6px 0;white-space:pre-wrap}small{color:#6b6460}nav a{margin-right:14px}a{color:#d43f66}blockquote{margin:10px 0 0;padding:8px 14px;background:#fff1f3;border-radius:14px}.pics{display:grid;gap:8px;margin-top:10px}img{max-width:100%;border-radius:12px}</style>
<h1>오늘의 우리</h1><p><small>${esc(b.made)}에 내려받은 기록</small></p><nav>${shown.map((s) => `<a href="#${s.id}">${s.name} ${s.list.length}</a>`).join("")}</nav>
${shown.map((s) => `<h2 id="${s.id}">${s.name}</h2>${s.list.join("\n")}`).join("\n")}</html>`;
}
