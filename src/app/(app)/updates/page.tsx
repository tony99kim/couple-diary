import { Suspense } from "react";
import { ChevronDown } from "lucide-react";
import { GuideTips } from "@/components/guide-tips";
import { Card, Loading, PageHeader } from "@/components/ui";
import { UpdatesRead } from "@/components/updates-read";
import { getDots } from "@/lib/data";
import { formatDayY } from "@/lib/time";
import { releasesFor, type Release } from "@/lib/updates";

/** 하루에 소식이 많으면 앞의 몇 개만 보이고 나머지는 접어 둬요 */
const FIRST = 3;

export default function UpdatesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Updates />
    </Suspense>
  );
}

async function Updates() {
  const releases = releasesFor(!!(await getDots()).mine);
  const days: { date: string; items: Release[] }[] = [];
  for (const r of releases) {
    const last = days.at(-1);
    if (last?.date === r.date) last.items.push(r);
    else days.push({ date: r.date, items: [r] });
  }
  return (
    <>
      <PageHeader subtitle="앱에 새로 생기고 바뀐 것" title="업데이트 소식" />
      <UpdatesRead latest={releases[0]?.no ?? 0} />
      <div className="flex flex-col gap-3">
        {days.map(({ date, items }, i) => (
          <Card key={date} className="!px-5 !py-4">
            <h2 className="text-xs font-semibold text-brand-600">
              {formatDayY(date)}
              {items.length > 1 && <span className="ml-1.5 text-stone-400">{items.length}개</span>}
            </h2>
            <Rows items={items.slice(0, FIRST)} open={i === 0} />
            {items.length > FIRST && (
              <details className="group/more">
                <summary className="flex cursor-pointer list-none items-center gap-1 py-2.5 text-sm font-semibold text-stone-500 group-open/more:hidden [&::-webkit-details-marker]:hidden">
                  {items.length - FIRST}개 더 보기 <ChevronDown className="size-4" />
                </summary>
                <Rows items={items.slice(FIRST)} />
              </details>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}

/** 하루치 소식 목록. 누르면 그 소식만 펼쳐져요. open이면 맨 앞 것을 펼쳐 둬요. */
function Rows({ items, open }: { items: Release[]; open?: boolean }) {
  return items.map((r, i) => (
    <details key={r.no} className="group" open={open && i === 0}>
      <summary className="flex cursor-pointer list-none items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 break-keep text-[15px] font-bold text-stone-800">{r.title}</span>
        <ChevronDown className="size-5 shrink-0 text-stone-400 transition group-open:rotate-180" />
      </summary>
      <div className="pb-3 pt-1">
        <GuideTips tips={r.items} />
      </div>
    </details>
  ));
}
