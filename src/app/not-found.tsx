import Link from "next/link";

// 지워진 일기나 잘못된 주소를 열었을 때
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-5xl">🍃</p>
      <h1 className="text-lg font-bold text-stone-800">찾는 글이 없어요</h1>
      <p className="text-sm text-stone-500">지워졌거나 주소가 바뀌었을 수 있어요.</p>
      <Link href="/" className="mt-2 rounded-full bg-brand-500 px-5 py-2.5 text-sm font-semibold text-onbrand">
        홈으로
      </Link>
    </main>
  );
}
