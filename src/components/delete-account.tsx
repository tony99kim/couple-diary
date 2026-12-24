"use client";

import { useState, useTransition } from "react";
import { deleteAccount } from "@/app/login/actions";
import { clearThisDevice } from "@/components/logout-button";
import { Button, inputClass } from "@/components/ui";

export function DeleteAccount() {
  const [password, setPassword] = useState("");
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (pending || !sure || !password) return;
        setError(null);
        start(async () => {
          const r = await deleteAccount(password).catch(() => ({ error: "지우지 못했어요. 잠시 뒤 다시 해 주세요." }));
          if (r.error) return setError(r.error);
          await clearThisDevice(false);
          window.location.replace("/login");
        });
      }}
    >
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        placeholder="비밀번호"
        aria-label="비밀번호"
        className={inputClass}
      />
      <label className="flex items-center gap-2 px-1 text-sm text-stone-600">
        <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="size-4 accent-danger-500" />
        모두 지워지고 되돌릴 수 없다는 걸 확인했어요
      </label>
      {error && <p role="alert" className="px-1 text-sm text-danger-600">{error}</p>}
      <Button type="submit" size="lg" variant="danger" disabled={pending || !sure || !password}>
        {pending ? "지우는 중…" : "내 계정과 기록 모두 삭제"}
      </Button>
    </form>
  );
}
