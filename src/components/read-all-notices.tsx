"use client";

import { useEffect } from "react";
import { readAllNotices } from "@/app/actions";

/** 알림함을 열면 모두 읽음으로 (목록의 점은 이번 화면에선 그대로 보여요) */
export function ReadAllNotices() {
  useEffect(() => {
    readAllNotices().catch(() => {});
  }, []);
  return null;
}
