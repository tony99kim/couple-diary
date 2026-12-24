import { ChevronDown } from "lucide-react";
import type { ConsentText } from "@/lib/consent";
import { cx } from "@/components/ui";

/** 동의 한 가지: 체크 칸과, 누르면 펼쳐지는 자세한 내용 */
export function ConsentCheck({ name, text, label, checked, onChange, open = false }: {
  name?: string;
  text?: ConsentText;
  label: string;
  checked?: boolean;
  onChange?: (v: boolean) => void;
  open?: boolean;
}) {
  const box = (
    <label className="flex items-start gap-2.5 text-sm leading-6 text-stone-700">
      <input
        type="checkbox"
        name={name}
        value="1"
        required={!!name}
        {...(onChange ? { checked, onChange: (e) => onChange(e.target.checked) } : {})}
        className="mt-1 size-4 shrink-0 accent-brand-500"
      />
      <span className="break-keep">{label}</span>
    </label>
  );
  if (!text) return box;
  return (
    <div>
      {box}
      <details open={open} className="group ml-6.5">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 py-1 text-xs font-semibold text-stone-500 [&::-webkit-details-marker]:hidden">
          자세히 보기 <ChevronDown className="size-3.5 transition group-open:rotate-180" />
        </summary>
        <ConsentRows text={text} className="mb-1" />
      </details>
    </div>
  );
}

export function ConsentRows({ text, className = "" }: { text: ConsentText; className?: string }) {
  return (
    <dl className={cx("flex flex-col gap-1.5 rounded-2xl bg-brand-50/60 px-3.5 py-3 text-xs leading-5", className)}>
      {text.rows.map((r) => (
        <div key={r.label} className="flex gap-2">
          <dt className="w-14 shrink-0 font-semibold text-stone-500">{r.label}</dt>
          <dd className="break-keep text-stone-600">{r.text}</dd>
        </div>
      ))}
    </dl>
  );
}
