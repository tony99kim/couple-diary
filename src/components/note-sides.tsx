import Link from "next/link";
import { cx } from "@/components/ui";
import { josa } from "@/lib/josa";

/** 노트의 두 쪽: 내가 상대를 본 것과, 상대가 나를 본 것. 두 사람 화면이 똑같이 생겼어요. */
export function NoteSides({ side, partnerName, waiting }: { side: "mine" | "me"; partnerName: string; waiting: number }) {
  const item = (on: boolean) => cx("flex min-w-0 items-center justify-center gap-1.5 rounded-full px-2 py-2.5 text-sm font-semibold", on ? "bg-brand-500 text-onbrand" : "text-stone-500");
  return (
    <nav aria-label="노트" className="grid grid-cols-2 gap-1 rounded-full bg-white/80 p-1 ring-1 ring-brand-100">
      <Link href="/note" replace aria-current={side === "mine" ? "page" : undefined} className={item(side === "mine")}>
        <span className="truncate">내가 본 {partnerName}</span>
      </Link>
      <Link href="/note/me" replace aria-current={side === "me" ? "page" : undefined} className={item(side === "me")}>
        <span className="truncate">{josa(partnerName, "이/가")} 본 나</span>
        {waiting > 0 && <span className={cx("shrink-0 rounded-full px-1.5 text-[11px] font-bold leading-[18px]", side === "me" ? "bg-onbrand text-brand-600" : "bg-brand-500 text-onbrand")}>{waiting}</span>}
      </Link>
    </nav>
  );
}
