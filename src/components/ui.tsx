import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx("rounded-[28px] bg-white/90 p-5 shadow-soft ring-1 ring-brand-100/60 backdrop-blur", className)}>
      {children}
    </section>
  );
}

export function SectionTitle({ icon, children, action }: { icon?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-[15px] font-bold text-stone-800">
        {icon && <span className="flex size-7 items-center justify-center rounded-full bg-brand-50 text-brand-500">{icon}</span>}
        {children}
      </h2>
      {action}
    </div>
  );
}

export function Loading() {
  return (
    <div className="flex flex-col gap-4 py-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-28 animate-pulse rounded-[28px] bg-white/70" />
      ))}
    </div>
  );
}

export const inputClass =
  "w-full min-w-0 rounded-2xl border-0 bg-brand-50/60 px-4 py-3 text-[15px] text-stone-800 outline-none ring-1 ring-brand-100 placeholder:text-stone-400 focus:bg-white focus:ring-2 focus:ring-brand-300 transition";

const variants = {
  primary: "bg-brand-500 text-onbrand shadow-[0_6px_16px_-6px_rgb(236_90_126/0.6)] active:bg-brand-600",
  soft: "bg-brand-50 text-brand-600 active:bg-brand-100",
  ghost: "bg-transparent text-stone-500 active:bg-stone-100",
};

type Variant = keyof typeof variants;

export function Button({
  className = "",
  variant = "primary",
  size = "md",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition active:scale-[0.97] disabled:opacity-50",
        size === "sm" && "px-3.5 py-2 text-sm",
        size === "md" && "px-5 py-3 text-[15px]",
        size === "lg" && "w-full px-5 py-4 text-base",
        variants[variant],
        className,
      )}
    />
  );
}

export function LinkButton({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: Variant;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition active:scale-[0.97]",
        variants[variant],
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 pt-2">
      <div>
        {subtitle && <p className="text-sm font-medium text-brand-500">{subtitle}</p>}
        <h1 className="text-[26px] font-extrabold tracking-tight text-stone-900">{title}</h1>
      </div>
      {action}
    </header>
  );
}

export function Badge({ children, tone = "brand" }: { children: ReactNode; tone?: "brand" | "stone" | "amber" }) {
  const tones = {
    brand: "bg-brand-50 text-brand-600",
    stone: "bg-stone-100 text-stone-500",
    amber: "bg-amber-50 text-amber-600",
  };
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", tones[tone])}>
      {children}
    </span>
  );
}

export function Empty({ emoji, title, desc, action }: { emoji: string; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[28px] bg-white/60 px-6 py-10 text-center ring-1 ring-dashed ring-brand-200">
      <span className="text-4xl">{emoji}</span>
      <p className="font-semibold text-stone-700">{title}</p>
      {desc && <p className="text-sm text-stone-500">{desc}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** 상단 세그먼트 탭 (링크 기반) */
export function Segments({ items }: { items: { href: string; label: ReactNode; active: boolean }[] }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]">
      <div className="flex w-max gap-2">
        {items.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            scroll={false}
            className={cx(
              "whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition",
              it.active ? "bg-ink text-onink" : "bg-white/80 text-stone-500 ring-1 ring-brand-100",
            )}
          >
            {it.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
