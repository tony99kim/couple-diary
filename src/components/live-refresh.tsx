"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { listen } from "@/lib/realtime";

/** 상대가 쓰거나 바꾼 걸 바로 보여줄 표들 (Supabase 실시간) */
const TABLES = ["profiles", "prayers", "answers", "diaries", "comments", "reactions", "wishes", "mood_pings"] as const;
/** 나중에 추가한 표. SQL을 실행하기 전이어도 위 표들의 실시간이 멈추지 않게 따로 구독해요. */
const EXTRA_TABLES = ["feedback", "plans", "couples", "dot_friends", "wish_kinds", "talks", "dot_lines"] as const;
/** "삭제" 신호는 권한과 상관없이 모든 커플에게 와서 듣지 않아요. 지운 건 couples.touched_at이 바뀌는 걸로 알아요. */
const EVENTS = ["INSERT", "UPDATE"] as const;
/** 줄 주인만 바꿀 수 있는 표의 주인 칸. 위시·일정은 상대가 바꿔도 주인이 그대로라 여기에 넣으면 안 돼요. */
const OWNER: Partial<Record<(typeof TABLES)[number], string>> = {
  profiles: "id",
  prayers: "author_id",
  answers: "user_id",
  diaries: "author_id",
  comments: "author_id",
  reactions: "user_id",
  mood_pings: "from_id",
};
/** 이 화면에서 방금 만졌다고 보는 시간. 저장하면 화면이 이미 새로 그려져서 또 부르지 않아요. */
const JUST_TOUCHED_MS = 10_000;

/** 옛 화면이 나왔을 때 서버에 다시 닿는지 물어보는 간격 */
const RETRY_MS = [1_000, 3_000, 6_000, 15_000, 30_000];

/**
 * 화면을 새로 불러오는 일을 모두 여기서 맡아요. 겹쳐서 두세 번 부르지 않게 한 번으로 모아요.
 * - 둘 중 누가 마음·기도·질문 답·일기·댓글·하트·위시 등을 바꿨을 때
 * - 앱을 내렸다가 5초 넘게 지나 다시 열거나, 내려 둔 동안 바뀐 게 있을 때 (실시간에 없는 노트·챙김 달력도 최신이 돼요)
 * - 끊긴 인터넷이 돌아왔을 때
 * - 연결이 잠깐 안 돼서 저장해 둔 옛 화면이 나왔을 때 (sw.js가 <html data-old>로 알려 줘요)
 * 쓰던 글(입력칸)은 그대로 남아요.
 */
export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let missed = false;
    let hiddenAt = 0;
    let touchedAt = 0;
    const refresh = (wait = 400) => {
      if (document.visibilityState !== "visible") {
        missed = true;
        return;
      }
      // 한 번 저장에 여러 번 올 수 있어서 잠깐 모았다가 한 번만 새로고침
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        router.refresh();
      }, wait);
    };
    const onVisible = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        // 기다리던 새로고침이 있었으면 다시 열 때 해요
        if (timer) missed = true;
        clearTimeout(timer);
        return;
      }
      const away = !!hiddenAt && Date.now() - hiddenAt > 5_000;
      if ((away || missed) && navigator.onLine) {
        missed = false;
        refresh(0);
      }
    };
    const onOnline = () => refresh(0);
    const onTouch = () => {
      touchedAt = Date.now();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    window.addEventListener("pointerdown", onTouch, { passive: true });
    window.addEventListener("keydown", onTouch, { passive: true });

    // 서버에 닿는 것을 확인하고 나서 새로고침해요. 안 닿을 때 하면 옛 화면을 또 열게 돼요
    let retry: ReturnType<typeof setTimeout> | undefined;
    const catchUp = (n: number) => {
      if (!("old" in document.documentElement.dataset) || n >= RETRY_MS.length) return;
      retry = setTimeout(async () => {
        const ok = await fetch("/manifest.webmanifest", { method: "HEAD", cache: "no-store" }).then((r) => r.ok, () => false);
        if (!ok) return catchUp(n + 1);
        delete document.documentElement.dataset.old;
        refresh(0);
      }, RETRY_MS[n]);
    };
    catchUp(0);

    const stop = listen(async (supabase) => {
      const { data } = await supabase.auth.getSession();
      const me = data.session?.user.id;
      let channel = supabase.channel(`live-${Math.random().toString(36).slice(2)}`);
      for (const table of TABLES) {
        const owner = OWNER[table];
        for (const event of EVENTS) {
          channel = channel.on("postgres_changes", { event: event as "INSERT", schema: "public", table }, ({ new: row }: { new: Record<string, unknown> }) => {
            // 일기 임시저장(2초마다)은 화면에 안 보이니 새로고침하지 않아요
            if (table === "diaries" && row.is_draft) return;
            // 내가 이 화면에서 방금 저장한 거예요. 다른 기기에서 쓴 내 글이면 여기는 만지지 않았을 테니 새로고침해요.
            if (owner && me && row[owner] === me && Date.now() - touchedAt < JUST_TOUCHED_MS) return;
            refresh();
          });
        }
      }
      channel.subscribe();
      const extras = EXTRA_TABLES.map((table) =>
        supabase
          .channel(`live-${table}-${Math.random().toString(36).slice(2)}`)
          .on("postgres_changes", { event: "INSERT", schema: "public", table }, () => refresh())
          .on("postgres_changes", { event: "UPDATE", schema: "public", table }, () => refresh())
          .subscribe(),
      );
      return [channel, ...extras];
    });
    return () => {
      clearTimeout(timer);
      clearTimeout(retry);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pointerdown", onTouch);
      window.removeEventListener("keydown", onTouch);
      stop();
    };
  }, [router]);
  return null;
}
