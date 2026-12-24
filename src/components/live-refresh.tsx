"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** 상대가 쓰거나 바꾼 걸 바로 보여줄 표들 (Supabase 실시간) */
const TABLES = ["profiles", "prayers", "answers", "diaries", "comments", "reactions", "wishes", "mood_pings"] as const;
/** 나중에 추가한 표. SQL을 실행하기 전이어도 위 표들의 실시간이 멈추지 않게 따로 구독해요. */
const EXTRA_TABLES = ["feedback", "plans", "couples", "dot_friends", "wish_kinds"] as const;
/** "삭제" 신호는 권한과 상관없이 모든 커플에게 와서 듣지 않아요. 지운 건 couples.touched_at이 바뀌는 걸로 알아요. */
const EVENTS = ["INSERT", "UPDATE"] as const;

/**
 * 둘 중 누가 마음·기도·질문 답·일기·댓글·하트·위시를 바꾸면 지금 보고 있는 화면을 바로 새로 불러와요.
 * 쓰던 글(입력칸)은 그대로 남아요. 앱을 내려 둔 동안 온 변경은 다시 열 때 한 번만 새로고침해요.
 */
export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let missed = false;
    const refresh = () => {
      if (document.visibilityState !== "visible") {
        missed = true;
        return;
      }
      // 한 번 저장에 여러 번 올 수 있어서 잠깐 모았다가 한 번만 새로고침
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 400);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible" && missed) {
        missed = false;
        refresh();
      }
    };
    let channel = supabase.channel(`live-${Math.random().toString(36).slice(2)}`);
    for (const table of TABLES) {
      for (const event of EVENTS) {
        channel = channel.on("postgres_changes", { event: event as "INSERT", schema: "public", table }, (payload) => {
          // 일기 임시저장(2초마다)은 화면에 안 보이니 새로고침하지 않아요
          if (table === "diaries" && (payload.new as { is_draft?: boolean } | null)?.is_draft) return;
          refresh();
        });
      }
    }
    channel.subscribe();
    const extras = EXTRA_TABLES.map((table) =>
      supabase
        .channel(`live-${table}-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table }, refresh)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table }, refresh)
        .subscribe(),
    );
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
      for (const c of extras) supabase.removeChannel(c);
    };
  }, [router]);
  return null;
}
