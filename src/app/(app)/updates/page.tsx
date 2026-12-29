import { Suspense } from "react";
import { ChevronDown } from "lucide-react";
import { GuideTips } from "@/components/guide-tips";
import { Card, Loading, PageHeader } from "@/components/ui";
import { UpdatesRead } from "@/components/updates-read";
import { getDots } from "@/lib/data";
import { formatDayY } from "@/lib/time";
import { releasesFor } from "@/lib/updates";

export default function UpdatesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Updates />
    </Suspense>
  );
}

async function Updates() {
  const releases = releasesFor(!!(await getDots()).mine);
  return (
    <>
      <PageHeader subtitle="앱에 새로 생기고 바뀐 것" title="업데이트 소식" />
      <UpdatesRead latest={releases[0]?.no ?? 0} />
      <div className="flex flex-col gap-3">
        {releases.map((r, i) => (
          <Card key={r.no} className="!p-0">
            <details className="group" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center gap-3 p-5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-brand-600">{formatDayY(r.date)}</span>
                  <span className="mt-0.5 block break-keep text-[15px] font-bold text-stone-800">{r.title}</span>
                </span>
                <ChevronDown className="size-5 shrink-0 text-stone-400 transition group-open:rotate-180" />
              </summary>
              <div className="px-5 pb-5">
                <GuideTips tips={r.items} />
              </div>
            </details>
          </Card>
        ))}
      </div>
    </>
  );
}
