"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GuideTips } from "@/components/guide-tips";
import { NoteSheet } from "@/components/note-sheet";
import { Button } from "@/components/ui";
import { formatDayY } from "@/lib/time";
import type { Release } from "@/lib/updates";
import { readSeen, unseenReleases, writeSeen } from "@/lib/updates-seen";

/** 홈을 열었을 때 아직 안 본 업데이트를 한 번 알려 줘요. 쓰던 글을 가리지 않게 다른 화면에서는 띄우지 않아요. */
export function UpdatePopup({ releases, isNew }: { releases: Release[]; isNew: boolean }) {
  const router = useRouter();
  const [show, setShow] = useState<Release[]>([]);
  const latest = releases[0]?.no ?? 0;

  useEffect(() => {
    const check = () => {
      const seen = readSeen();
      // 막 가입한 사람에게는 모든 게 새것이라 지금까지의 소식은 본 것으로 쳐요
      if (seen === null && isNew) return writeSeen(latest);
      // 앱을 켜 둔 채 새 소식이 왔는데 글을 쓰는 중이면 다음에 열 때 알려 줘요
      if (document.activeElement?.matches("input, textarea") || document.querySelector("[aria-modal=true]")) return;
      const next = unseenReleases(releases, seen);
      if (next.length) setShow(next);
    };
    check();
    // releases는 새로고침마다 새 배열이라, 새 소식이 왔는지는 번호로 봐요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest, isNew]);

  if (!show.length) return null;
  const close = () => {
    writeSeen(latest);
    setShow([]);
  };
  return (
    <NoteSheet title="🎁 새로워졌어요" onClose={close}>
      {show.map((r) => (
        <section key={r.no} className="flex flex-col gap-3">
          <div className="rounded-2xl bg-brand-50 px-4 py-3">
            <p className="text-xs font-semibold text-brand-600">{formatDayY(r.date)}</p>
            <h3 className="break-keep text-[15px] font-bold text-stone-900">{r.title}</h3>
          </div>
          <GuideTips tips={r.items} />
        </section>
      ))}
      <div className="sticky -bottom-5 -mx-5 -mb-5 flex gap-2 bg-white px-5 pb-5 pt-3">
        <Button
          type="button"
          variant="soft"
          className="flex-1"
          onClick={() => {
            close();
            router.push("/updates");
          }}
        >
          지난 소식 보기
        </Button>
        <Button type="button" className="flex-1" onClick={close}>
          확인
        </Button>
      </div>
    </NoteSheet>
  );
}
