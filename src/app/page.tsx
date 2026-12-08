import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "./login/actions";

const sections = [
  { emoji: "📔", title: "교환일기", desc: "서로의 하루에 댓글 달기 · 나만 보는 일기", step: 2 },
  { emoji: "🙏", title: "오늘의 기도 한 줄", desc: "하루를 마무리하는 한 줄 메시지", step: 3 },
  { emoji: "🌤️", title: "지금 내 마음", desc: "기분과 상태를 살짝 알려 주기", step: 3 },
  { emoji: "📍", title: "가고 싶은 곳 · 먹고 싶은 것", desc: "인스타 링크를 붙여 두고 같이 가기", step: 4 },
  { emoji: "🎁", title: "좋아하는 것 · 받고 싶은 선물", desc: "서로의 취향 메모장", step: 4 },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-5 py-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">우리 교환일기 💌</h1>
        <form action={logout}>
          <button className="text-sm text-stone-400">로그아웃</button>
        </form>
      </header>

      <Suspense fallback={<p className="text-stone-400">불러오는 중…</p>}>
        <Greeting />
      </Suspense>

      <ul className="flex flex-col gap-3">
        {sections.map((s) => (
          <li
            key={s.title}
            className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm"
          >
            <span className="text-3xl">{s.emoji}</span>
            <div className="flex-1">
              <p className="font-semibold">{s.title}</p>
              <p className="text-sm text-stone-500">{s.desc}</p>
            </div>
            <span className="rounded-full bg-rose-50 px-2 py-1 text-xs text-rose-400">
              곧 만나요
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}

async function Greeting() {
  const user = await getCurrentUser();
  return (
    <p className="text-stone-600">
      안녕, <span className="font-semibold">{user.email.split("@")[0]}</span>!
      오늘 하루는 어땠어?
    </p>
  );
}
