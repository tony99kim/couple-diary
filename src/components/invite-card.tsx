"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui";

export function InviteCard() {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/signup`;
    const data = { title: "오늘의 우리", text: "우리 둘만의 공간 '오늘의 우리'에 들어와 줘 💌", url };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch {
        /* 취소 */
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-400 to-brand-500 p-5 text-onbrand shadow-soft">
      <span className="pointer-events-none absolute -right-4 -top-6 text-[96px] opacity-20">💌</span>
      <p className="text-lg font-bold">아직 혼자예요</p>
      <p className="mt-1 text-sm text-onbrand/85">가입 링크를 보내면 바로 둘만의 일기장이 열려요.</p>
      <Button variant="soft" size="sm" className="mt-4 bg-white text-brand-600" onClick={share}>
        <Share2 className="size-4" /> {copied ? "링크를 복사했어요" : "초대 링크 보내기"}
      </Button>
    </section>
  );
}
