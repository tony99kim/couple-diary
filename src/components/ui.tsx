import type { ComponentProps, ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-white p-4 shadow-sm ${className}`}>{children}</section>;
}

export function Loading() {
  return <p className="py-10 text-center text-stone-400">불러오는 중…</p>;
}

export const inputClass =
  "w-full rounded-xl border border-rose-100 bg-white px-3 py-2 outline-none focus:border-rose-300";

export function Button({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={`rounded-xl bg-rose-400 px-4 py-2 font-semibold text-white active:bg-rose-500 disabled:opacity-60 ${className}`}
    />
  );
}

export function PageTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex items-center justify-between">
      <h1 className="text-2xl font-bold">{children}</h1>
      {right}
    </header>
  );
}
