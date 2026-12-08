"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cx } from "@/components/ui";

type Theme = "light" | "dark" | "system";
const OPTIONS: { v: Theme; label: string; Icon: typeof Sun }[] = [
  { v: "light", label: "밝게", Icon: Sun },
  { v: "dark", label: "어둡게", Icon: Moon },
  { v: "system", label: "휴대폰 설정", Icon: Monitor },
];

const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const read = () => (document.documentElement.getAttribute("data-theme") as Theme) || "light";

export function ThemePicker() {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  const pick = (t: Theme) => {
    localStorage.setItem("theme", t);
    document.documentElement.setAttribute("data-theme", t);
    listeners.forEach((l) => l());
    const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#171113" : "#fff6f3");
  };
  return (
    <div className="grid grid-cols-3 gap-1 rounded-full bg-stone-50 p-1">
      {OPTIONS.map(({ v, label, Icon }) => (
        <button
          key={v}
          type="button"
          onClick={() => pick(v)}
          className={cx(
            "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full py-2.5 text-sm font-semibold transition",
            theme === v ? "bg-white text-stone-800 shadow-soft" : "text-stone-400",
          )}
        >
          <Icon className="size-4" /> {label}
        </button>
      ))}
    </div>
  );
}
