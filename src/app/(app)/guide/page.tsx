import { Suspense } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { GuideTips } from "@/components/guide-tips";
import { Card, Loading, PageHeader } from "@/components/ui";
import { getDots } from "@/lib/data";
import { GUIDE } from "@/lib/guide";

export default function GuidePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Guide />
    </Suspense>
  );
}

async function Guide() {
  const dot = !!(await getDots()).mine;
  return (
    <>
      <PageHeader subtitle="궁금할 때 펼쳐 보세요" title="앱 사용설명서" />
      <div className="flex flex-col gap-3">
        {GUIDE.map((s) => (
          <Card key={s.key} className="!p-0">
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 p-5 [&::-webkit-details-marker]:hidden">
                <span className="text-xl">{s.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold text-stone-800">{s.title}</span>
                  <span className="block break-keep text-xs leading-5 text-stone-500">{s.intro}</span>
                </span>
                <ChevronDown className="size-5 shrink-0 text-stone-400 transition group-open:rotate-180" />
              </summary>
              <div className="px-5 pb-5">
                <GuideTips tips={s.tips.filter((t) => dot || !t.dot)} />
                {s.href && (
                  <Link href={s.href} className="mt-4 block rounded-full bg-brand-50 py-3 text-center text-sm font-semibold text-brand-600">
                    {s.title} 화면으로 가기
                  </Link>
                )}
              </div>
            </details>
          </Card>
        ))}
      </div>
    </>
  );
}
