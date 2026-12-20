"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** 누가 마음·한마디를 바꾸면 홈 화면을 바로 새로 불러와요 (Supabase 실시간) */
export function MoodLive() {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase
      .channel("mood-live")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, () => {
        // 한 번 저장에 여러 번 올 수 있어서 잠깐 모았다가 한 번만 새로고침
        clearTimeout(timer);
        timer = setTimeout(() => router.refresh(), 300);
      })
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [router]);
  return null;
}
