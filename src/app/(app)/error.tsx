"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Empty, LinkButton } from "@/components/ui";

// 화면을 불러오거나 보내다가 문제가 생기면 보여 줘요 (기본 영어 오류 화면 대신)
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    console.error(error);
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [error]);

  const retry = () =>
    start(() => {
      router.refresh();
      reset();
    });

  return (
    <div className="pt-10">
      <Empty
        emoji={offline ? "📡" : "🥲"}
        title={offline ? "인터넷이 끊겼어요" : "잠깐 문제가 생겼어요"}
        desc={offline ? "연결되면 다시 시도해 주세요. 쓰던 일기는 이 기기에 보관돼 있어요." : "다시 시도하면 대부분 해결돼요."}
        action={
          <div className="flex items-center gap-2">
            <Button onClick={retry} disabled={pending}>
              {pending ? "불러오는 중…" : "다시 시도"}
            </Button>
            <LinkButton href="/" variant="soft">
              홈으로
            </LinkButton>
          </div>
        }
      />
    </div>
  );
}
