import type { GuideTip } from "@/lib/guide";

export function GuideTips({ tips }: { tips: GuideTip[] }) {
  return (
    <dl className="flex flex-col divide-y divide-brand-100/60">
      {tips.map((t) => (
        <div key={t.q} className="py-3 first:pt-0 last:pb-0">
          <dt className="text-[15px] font-semibold text-stone-800">{t.q}</dt>
          <dd className="mt-0.5 break-keep text-sm leading-6 text-stone-500">{t.a}</dd>
        </div>
      ))}
    </dl>
  );
}
