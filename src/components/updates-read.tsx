"use client";

import { useEffect } from "react";
import { writeSeen } from "@/lib/updates-seen";

/** 업데이트 소식 화면을 열어 봤으면 홈에서 팝업으로 또 알리지 않아요 */
export function UpdatesRead({ latest }: { latest: number }) {
  useEffect(() => writeSeen(latest), [latest]);
  return null;
}
