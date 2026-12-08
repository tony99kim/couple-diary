"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Check, CloudUpload, Lock, Users } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { discardDraft, publishDiary, saveDraft } from "@/app/actions";
import { setLeaveGuard } from "@/lib/leave-guard";
import { Button, cx } from "@/components/ui";
import { PhotoPicker } from "@/components/photo-picker";

type Props = {
  partnerName: string;
  initial?: { id: string; title: string | null; content: string; is_private: boolean; is_draft: boolean; photos?: string[] | null };
};

export function DiaryEditor({ partnerName, initial }: Props) {
  const [id, setId] = useState<string | null>(initial?.id ?? null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [isPrivate, setIsPrivate] = useState(initial?.is_private ?? false);
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? []);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(initial ? "saved" : "idle");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [publishing, startPublish] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // 이미 올린 일기를 고칠 땐 자동 임시저장하지 않아요 (고치는 중인 글이 바로 보이면 안 되니까)
  const isDraftMode = !initial || initial.is_draft;
  const dirty = useRef(false);
  const latest = useRef({ title, content, isPrivate, id, photos });
  useEffect(() => {
    latest.current = { title, content, isPrivate, id, photos };
  }, [title, content, isPrivate, id, photos]);

  const save = useCallback(async () => {
    const cur = latest.current;
    if (!cur.content.trim() && !cur.title.trim() && cur.photos.length === 0) return;
    setStatus("saving");
    try {
      const res = await saveDraft({ id: cur.id, title: cur.title, content: cur.content, is_private: cur.isPrivate, photos: cur.photos });
      setId(res.id);
      if (!cur.id) window.history.replaceState(null, "", `/diary/new?draft=${res.id}`);
      setSavedAt(new Date(res.savedAt).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }));
      setStatus("saved");
      dirty.current = false;
    } catch {
      setStatus("error");
    }
  }, []);

  // 입력이 멈추고 2초 뒤 자동 임시저장
  useEffect(() => {
    if (!isDraftMode || !dirty.current) return;
    const t = setTimeout(save, 2000);
    return () => clearTimeout(t);
  }, [title, content, isPrivate, photos, isDraftMode, save]);

  // 창을 닫거나 앱을 내릴 때도 저장
  useEffect(() => {
    if (!isDraftMode) return;
    const onHide = () => {
      if (document.visibilityState === "hidden" && dirty.current) void save();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [isDraftMode, save]);

  // 뒤로가기·아래 탭으로 나갈 때 물어보기
  const [leaving, setLeaving] = useState<null | (() => void)>(null);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const leavingRef = useRef(false);
  useEffect(() => {
    return setLeaveGuard((proceed) => {
      if (leavingRef.current) return false;
      const cur = latest.current;
      const hasContent = !!(cur.title.trim() || cur.content.trim() || cur.photos.length);
      // 새 일기·임시저장본: 내용이 있으면 물어봐요. 올린 일기 수정: 고친 게 있을 때만 물어봐요.
      const ask = isDraftMode ? hasContent : dirty.current;
      if (!ask) return false;
      setLeaving(() => proceed);
      return true;
    });
  }, [isDraftMode]);

  // 휴대폰 뒤로가기나 다른 방법으로 화면을 벗어나도 쓰던 건 임시저장해 둬요
  useEffect(() => {
    if (!isDraftMode) return;
    return () => {
      if (dirty.current && !leavingRef.current) void save();
    };
  }, [isDraftMode, save]);

  // PC에서 저장 전에 창을 닫으려 하면 브라우저가 한 번 확인해요
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const leaveWith = async (action: "save" | "discard" | "drop") => {
    const proceed = leaving;
    if (!proceed) return;
    setLeaveBusy(true);
    try {
      if (action === "save") await save();
      if (action === "discard" && latest.current.id) await discardDraft(latest.current.id);
    } finally {
      leavingRef.current = true;
      dirty.current = false;
      setLeaveBusy(false);
      setLeaving(null);
      proceed();
    }
  };

  const touch = () => {
    dirty.current = true;
    if (status === "saved") setStatus("idle");
  };

  const publish = () => {
    setError(null);
    leavingRef.current = true; // 올리는 중엔 나갈 때 임시저장하지 않아요
    startPublish(async () => {
      try {
        await publishDiary({ id, title, content, is_private: isPrivate, photos });
      } catch (e) {
        unstable_rethrow(e);
        leavingRef.current = false;
        setError("올리지 못했어요. 잠시 뒤 다시 시도해 주세요.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 공개 범위 */}
      <div className="grid grid-cols-2 gap-1 rounded-full bg-white/80 p-1 ring-1 ring-brand-100">
        {[
          { v: false, label: `${partnerName}와 함께 보기`, Icon: Users },
          { v: true, label: "나만 보기", Icon: Lock },
        ].map(({ v, label, Icon }) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              setIsPrivate(v);
              touch();
            }}
            className={cx(
              "flex items-center justify-center gap-1.5 truncate rounded-full py-2.5 text-sm font-semibold transition",
              isPrivate === v ? (v ? "bg-ink text-onink" : "bg-brand-500 text-onbrand") : "text-stone-500",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>
      <p className="-mt-2 px-2 text-xs text-stone-400">
        {isPrivate ? "나만 볼 수 있어요. 상대방에겐 보이지 않아요." : `올리면 ${partnerName}에게 알림이 가고 댓글을 달 수 있어요.`}
      </p>

      <div className="rounded-[28px] bg-white/90 p-5 shadow-soft ring-1 ring-brand-100/60">
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            touch();
          }}
          placeholder="제목 (없어도 괜찮아요)"
          className="w-full bg-transparent text-xl font-bold text-stone-900 outline-none placeholder:text-stone-300"
        />
        <div className="my-3 h-px bg-brand-100" />
        <textarea
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            touch();
          }}
          rows={14}
          placeholder="오늘 하루는 어땠어?"
          className="w-full resize-none bg-transparent text-[16px] leading-7 text-stone-700 outline-none placeholder:text-stone-300"
        />
        <div className="mt-2 border-t border-brand-100 pt-3">
          <PhotoPicker
            value={photos}
            onChange={(p) => {
              setPhotos(p);
              touch();
            }}
          />
        </div>
      </div>

      {error && <p className="px-2 text-sm text-brand-600">{error}</p>}

      {leaving && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[2px] md:items-center" onClick={() => !leaveBusy && setLeaving(null)}>
          <div className="w-full max-w-sm rounded-[28px] bg-white p-6 shadow-soft" onClick={(e) => e.stopPropagation()}>
            <p className="text-center text-3xl">{isDraftMode ? "📝" : "✏️"}</p>
            <h2 className="mt-2 text-center text-lg font-bold text-stone-900">{isDraftMode ? "쓰던 일기를 저장할까요?" : "고친 내용이 아직 저장 안 됐어요"}</h2>
            <p className="mt-1 text-center text-sm text-stone-500">
              {isDraftMode ? "임시저장하면 나중에 이어서 쓸 수 있어요." : "나가면 고친 내용은 사라지고 원래 일기는 그대로예요."}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              {isDraftMode ? (
                <>
                  <Button type="button" size="lg" disabled={leaveBusy} onClick={() => leaveWith("save")}>
                    {leaveBusy ? "저장 중…" : "임시저장하고 나가기"}
                  </Button>
                  <Button type="button" size="lg" variant="ghost" disabled={leaveBusy} onClick={() => leaveWith("discard")} className="text-stone-400">
                    저장 안 하고 지우기
                  </Button>
                </>
              ) : (
                <Button type="button" size="lg" variant="soft" disabled={leaveBusy} onClick={() => leaveWith("drop")}>
                  고친 내용 버리고 나가기
                </Button>
              )}
              <Button type="button" size="lg" variant="ghost" disabled={leaveBusy} onClick={() => setLeaving(null)}>
                계속 쓰기
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="sticky bottom-24 z-10 flex items-center gap-2 rounded-full bg-white/95 p-1.5 pl-4 shadow-soft ring-1 ring-brand-100 backdrop-blur">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-xs text-stone-400">
          {isDraftMode ? (
            status === "saving" ? (
              "저장 중…"
            ) : status === "saved" ? (
              <>
                <Check className="size-3.5 text-emerald-500" /> {savedAt ? `${savedAt} 임시저장됨` : "임시저장됨"}
              </>
            ) : status === "error" ? (
              "저장 실패, 다시 시도해 주세요"
            ) : (
              "자동으로 임시저장돼요"
            )
          ) : (
            "수정 중"
          )}
        </span>
        {isDraftMode && (
          <Button type="button" variant="soft" size="sm" onClick={save} disabled={status === "saving"}>
            <CloudUpload className="size-4" /> 임시저장
          </Button>
        )}
        <Button type="button" size="sm" onClick={publish} disabled={publishing || !content.trim()}>
          {publishing ? "올리는 중…" : isDraftMode ? "올리기" : "수정 완료"}
        </Button>
      </div>
    </div>
  );
}
