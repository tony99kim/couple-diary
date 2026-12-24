"use client";

import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import { X } from "lucide-react";
import { clearNotices, deleteNotice } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Card, Empty, cx } from "@/components/ui";
import { timeAgo } from "@/lib/time";

type Notice = { id: string; title: string; body: string | null; url: string | null; created_at: string; read_at: string | null };

/** 알림 목록. X로 하나씩, "모두 지우기"로 한 번에 지워요. 누르면 바로 사라지고, 못 지웠으면 다시 나타나요. */
export function NoticeList({ list }: { list: Notice[] }) {
  const [shown, hide] = useOptimistic(list, (now, id: string | "all") => (id === "all" ? [] : now.filter((n) => n.id !== id)));
  const [failed, setFailed] = useState(false);

  const run = async (id: string | "all", save: () => Promise<{ ok: boolean }>) => {
    hide(id);
    const ok = await save().then(
      (r) => r.ok,
      () => false,
    );
    startTransition(() => setFailed(!ok));
  };

  return (
    <>
      {failed && (
        <p role="alert" className="text-center text-sm font-medium text-danger-600">
          알림을 지우지 못했어요. 잠시 뒤 다시 눌러 주세요.
        </p>
      )}
      {shown.length === 0 ? (
        <Empty emoji="🔔" title="아직 새 소식이 없어요" desc="일기, 댓글, 기도, 마음 반응이 오면 여기에 모여요." />
      ) : (
        <div className="flex flex-col gap-1">
          {/* 보고 있던 목록까지만 지워요. 그사이 새로 온 알림은 남아요. */}
          <form action={() => run("all", () => clearNotices(list[0].created_at))} className="self-end">
            <ConfirmDelete
              look="text"
              label="모두 지우기"
              title="알림을 모두 지울까요?"
              desc="받은 알림만 사라져요. 일기나 댓글은 그대로 남아요."
              confirmLabel="모두 지우기"
              className="!text-sm"
            />
          </form>
          <Card className="p-2">
            <ul className="flex flex-col">
              {shown.map((n) => (
                <li key={n.id} className="flex items-center">
                  <Link href={n.url || "/"} className="flex min-w-0 flex-1 items-center gap-3 rounded-[20px] py-3 pl-3 pr-1 active:bg-brand-50/60">
                    <span className={cx("size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-brand-500")} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className={cx("truncate text-[15px]", n.read_at ? "font-medium text-stone-600" : "font-bold text-stone-900")}>{n.title}</p>
                      {n.body && <p className="truncate text-sm text-stone-500">{n.body}</p>}
                      <p className="mt-0.5 text-xs text-stone-400">{timeAgo(n.created_at)}</p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    aria-label={`알림 지우기: ${n.title}`}
                    onClick={() => startTransition(() => run(n.id, () => deleteNotice(n.id)))}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-stone-400 active:bg-brand-50"
                  >
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
