"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Share2 } from "lucide-react";
import { connectCouple, leaveCouple, renewInviteCode, type ConnectResult } from "@/app/actions";
import { CopyButton } from "@/components/copy-button";
import { Button, inputClass } from "@/components/ui";

const REASON: Record<Exclude<ConnectResult, "ok">, string> = {
  invalid: "맞는 코드가 없어요. 잘못 적었거나 7일이 지난 코드일 수 있어요.",
  self: "내 코드예요. 상대가 보낸 코드를 넣어 주세요.",
  already: "이미 상대와 연결돼 있어요.",
  taken: "이 코드의 주인은 이미 다른 사람과 연결됐어요.",
  limit: "여러 번 틀려서 잠시 막혔어요. 한 시간 뒤에 다시 해 주세요.",
  failed: "연결하지 못했어요. 잠시 뒤 다시 해 주세요.",
};

/** 내 초대 코드: 보내기, 복사, 새로 만들기 */
export function InviteCode({ code }: { code: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const pretty = `${code.slice(0, 4)}-${code.slice(4)}`;
  const share = async () => {
    const url = `${window.location.origin}/signup?code=${code}`;
    const text = `우리 둘만의 공간 '오늘의 우리'에 들어와 줘 💌 초대 코드: ${pretty}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "오늘의 우리", text, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setMsg("초대 링크를 복사했어요. 상대에게 붙여넣어 주세요.");
    } catch {
      setMsg("링크를 복사하지 못했어요. 위의 코드를 알려 주세요.");
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-brand-50/70 px-4 py-3">
        <p className="text-2xl font-extrabold tracking-[0.12em] text-stone-900">{pretty}</p>
        <CopyButton text={pretty} className="bg-white" />
      </div>
      <Button size="lg" onClick={share}>
        <Share2 className="size-4" /> 초대 링크 보내기
      </Button>
      {msg && <p role="status" className="px-1 text-sm text-stone-600">{msg}</p>}
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="break-keep text-xs leading-5 text-stone-500">7일 동안 쓸 수 있어요. 둘이 이어지면 코드는 사라져요.</p>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              try {
                await renewInviteCode();
                setMsg("새 코드로 바꿨어요. 예전 코드는 이제 쓸 수 없어요.");
              } catch {
                setMsg("코드를 바꾸지 못했어요. 잠시 뒤 다시 해 주세요.");
              }
            })
          }
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-stone-500 disabled:opacity-50"
        >
          <RefreshCw className="size-3.5" /> 새 코드
        </button>
      </div>
    </div>
  );
}

/** 상대가 보낸 코드 넣기 */
export function EnterCode({ initial, failed }: { initial: string; failed?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initial);
  const [error, setError] = useState<string | null>(failed && failed in REASON ? REASON[failed as keyof typeof REASON] : null);
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (pending || !code.trim()) return;
        setError(null);
        start(async () => {
          const r = await connectCouple(code).catch(() => "failed" as const);
          if (r === "ok") router.push("/");
          else setError(REASON[r] ?? REASON.failed);
        });
      }}
      className="flex flex-col gap-2"
    >
      <div className="flex items-center gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-label="상대의 초대 코드"
          placeholder="예: 7K2M-9QXA"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={20}
          className={inputClass}
        />
        <Button type="submit" disabled={pending || !code.trim()}>
          {pending ? "잇는 중…" : "연결"}
        </Button>
      </div>
      {error && <p role="alert" className="break-keep px-1 text-sm text-danger-600">{error}</p>}
    </form>
  );
}

/** 연결 끊기: 무슨 일이 생기는지 읽고 한 번 더 눌러야 해요 */
export function LeaveCouple({ partnerName }: { partnerName: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="self-center px-4 py-2 text-xs text-danger-600 underline underline-offset-4">
        연결 끊기
      </button>
    );
  }
  return (
    <section className="flex flex-col gap-3 rounded-[28px] bg-white/90 p-5 ring-1 ring-brand-200">
      <h2 className="text-[15px] font-bold text-stone-800">{partnerName}님과 연결을 끊을까요?</h2>
      <ul className="flex list-disc flex-col gap-1.5 break-keep pl-5 text-sm leading-6 text-stone-600">
        <li>함께 쓴 일기, 기도, 질문, 위시, 일정이 둘 다에게 숨겨져요. 지워지지는 않아요. 홈의 지금 마음은 비워져요.</li>
        <li>같은 두 사람이 다시 연결하면 숨겨 둔 기록이 돌아와요.</li>
        <li>나만 보기 일기, 노트, 챙김 달력은 그대로 남아요. 내가 알려준 노트는 상대에게 더는 보이지 않아요.</li>
        <li>상대의 화면에서도 바로 연결이 풀려요. 따로 알림은 가지 않아요.</li>
      </ul>
      {error && <p role="alert" className="text-sm text-danger-600">끊지 못했어요. 잠시 뒤 다시 해 주세요.</p>}
      <div className="flex gap-2">
        <Button variant="neutral" className="flex-1" disabled={pending} onClick={() => setOpen(false)}>
          그대로 두기
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(false);
              const r = await leaveCouple().catch(() => ({ ok: false }));
              if (!r.ok) return setError(true);
              // 이 기기에 저장해 둔 함께 쓴 화면과 사진도 지워요
              navigator.serviceWorker?.controller?.postMessage("logout");
              setOpen(false);
            })
          }
        >
          {pending ? "끊는 중…" : "연결 끊기"}
        </Button>
      </div>
    </section>
  );
}
