"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Check, CloudUpload, ImagePlus, Lock, Users } from "lucide-react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { discardDraft, publishDiary, saveDraft } from "@/app/actions";
import { useBottomBar } from "@/lib/bottom-bar";
import { setLeaveGuard } from "@/lib/leave-guard";
import { useBackClose } from "@/lib/use-back-close";
import { Button, cx } from "@/components/ui";
import { PhotoPicker, type PhotoPickerHandle } from "@/components/photo-picker";
import { grow } from "@/lib/grow";
import { MAX } from "@/lib/limits";
import { josa } from "@/lib/josa";

// 이 기기에 쓰던 내용을 같이 보관해요. 인터넷이 끊겨 서버 저장이 안 돼도 글이 사라지지 않게.
type Backup = { title: string; content: string; isPrivate: boolean; photos: string[]; at: number };
const backupKey = (id: string | null) => `diary-backup:${id ?? "new"}`;
function readBackup(id: string | null): Backup | null {
  try {
    return JSON.parse(localStorage.getItem(backupKey(id)) ?? "null");
  } catch {
    return null;
  }
}
function writeBackup(id: string | null, b: Backup) {
  try {
    localStorage.setItem(backupKey(id), JSON.stringify(b));
  } catch {}
}
function clearBackup(...ids: (string | null)[]) {
  try {
    for (const id of ids) localStorage.removeItem(backupKey(id));
  } catch {}
}

type Props = {
  partnerName: string;
  initial?: { id: string; title: string | null; content: string; is_private: boolean; is_draft: boolean; photos?: string[] | null; updated_at?: string | null };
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
  const [restored, setRestored] = useState(false);
  const [offline, setOffline] = useState(false);

  // 이미 올린 일기를 고칠 땐 자동 임시저장하지 않아요 (고치는 중인 글이 바로 보이면 안 되니까)
  const isDraftMode = !initial || initial.is_draft;
  const dirty = useRef(false);
  /** 이 화면에서 임시저장한 적이 있는지. 나갈 때 홈·일기 목록의 "쓰다 만 일기"를 맞춰요. */
  const savedHere = useRef(false);
  const router = useRouter();
  const publishingRef = useRef(false);
  const [uploading, setUploading] = useState(false);
  const picker = useRef<PhotoPickerHandle>(null);
  // 서버가 준 초안 번호. 화면이 다시 그려지기 전에도 바로 쓸 수 있게 따로 들고 있어요.
  const idRef = useRef<string | null>(initial?.id ?? null);
  // 진행 중인 임시저장. 겹쳐 보내면 초안이 두 개 생겨서, 앞의 것이 끝난 뒤에 보내요.
  const saving = useRef<Promise<void> | null>(null);
  const latest = useRef({ title, content, isPrivate, photos });
  useEffect(() => {
    latest.current = { title, content, isPrivate, photos };
  }, [title, content, isPrivate, photos]);

  // 처음 열 때: 이 기기에 서버보다 새로운 내용(저장이 안 됐던 것)이 남아 있으면 불러와요
  useEffect(() => {
    const b = readBackup(initial?.id ?? null);
    if (!b) return;
    const same = b.title === (initial?.title ?? "") && b.content === (initial?.content ?? "") && b.photos.join() === (initial?.photos ?? []).join();
    // 이 기기 보관본보다 서버 글이 더 나중에 고쳐졌으면 (다른 기기에서 고쳤으면) 보관본은 예전 거라 버려요
    const serverAt = initial?.updated_at ? Date.parse(initial.updated_at) : NaN;
    const older = !Number.isNaN(serverAt) && b.at <= serverAt;
    if (same || older || (!b.content.trim() && !b.title.trim() && !b.photos.length)) {
      clearBackup(initial?.id ?? null);
      return;
    }
    /* eslint-disable react-hooks/set-state-in-effect -- 한 번만 복원 */
    setTitle(b.title);
    setContent(b.content);
    setIsPrivate(b.isPrivate);
    setPhotos(b.photos);
    setRestored(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    dirty.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => grow(area.current), [content]);

  // 고칠 때마다 이 기기에 바로 보관
  useEffect(() => {
    if (!dirty.current) return;
    writeBackup(id ?? initial?.id ?? null, { title, content, isPrivate, photos, at: Date.now() });
  }, [title, content, isPrivate, photos, id, initial?.id]);

  const saveOnce = useCallback(async () => {
    // 올리는 중에는 임시저장하지 않아요 (올린 뒤에 같은 글이 임시저장본으로 또 생기지 않게)
    if (publishingRef.current) return;
    const cur = latest.current;
    if (!cur.content.trim() && !cur.title.trim() && cur.photos.length === 0) return;
    if (!navigator.onLine) {
      setStatus("error");
      return;
    }
    setStatus("saving");
    const curId = idRef.current;
    try {
      const res = await saveDraft({ id: curId, title: cur.title, content: cur.content, is_private: cur.isPrivate, photos: cur.photos });
      // 서버에 저장됐으니 기기 보관본은 지워요 (저장하는 사이 또 고쳤으면 남겨 둬요)
      idRef.current = res.id;
      savedHere.current = true;
      const now = latest.current;
      const unchanged = now.title === cur.title && now.content === cur.content && now.photos === cur.photos && now.isPrivate === cur.isPrivate;
      if (unchanged) {
        clearBackup(null, curId, res.id);
      } else {
        writeBackup(res.id, { title: now.title, content: now.content, isPrivate: now.isPrivate, photos: now.photos, at: Date.now() });
        clearBackup(null);
      }
      setId(res.id);
      // 이미 다른 화면으로 나갔으면 주소를 바꾸지 않아요
      if (!curId && window.location.pathname === "/diary/new") window.history.replaceState(null, "", `/diary/new?draft=${res.id}`);
      setSavedAt(new Date(res.savedAt).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }));
      setStatus("saved");
      if (unchanged) dirty.current = false;
    } catch {
      setStatus("error");
    }
  }, []);

  const save = useCallback(async () => {
    if (saving.current) {
      while (saving.current) await saving.current;
      // 기다리는 사이 다 저장됐으면 또 보내지 않아요
      if (!dirty.current) return;
    }
    const run = saveOnce().finally(() => {
      if (saving.current === run) saving.current = null;
    });
    saving.current = run;
    await run;
  }, [saveOnce]);

  // 입력이 멈추고 2초 뒤 자동 임시저장
  useEffect(() => {
    if (!isDraftMode || !dirty.current) return;
    const t = setTimeout(save, 2000);
    return () => clearTimeout(t);
  }, [title, content, isPrivate, photos, isDraftMode, save]);

  // 인터넷이 끊겼다가 돌아오면 바로 저장
  useEffect(() => {
    const update = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine && dirty.current && isDraftMode) void save();
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [isDraftMode, save]);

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
  useBackClose(!!leaving, () => !leaveBusy && setLeaving(null));
  useBottomBar(true);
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
      const left = dirty.current && !leavingRef.current ? save() : Promise.resolve();
      // 방금 본 홈·일기 목록은 잠깐 기억해 둔 화면으로 열려서, 임시저장한 것이 빠져 보이지 않게 새로 불러와요
      void left.then(() => {
        if (savedHere.current && !publishingRef.current) router.refresh();
      });
    };
  }, [isDraftMode, save, router]);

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
      if (action === "discard") {
        while (saving.current) await saving.current;
        if (idRef.current) await discardDraft(idRef.current);
      }
      if (action !== "save") clearBackup(null, idRef.current, initial?.id ?? null);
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
    if (!navigator.onLine) {
      setError("인터넷이 끊겨 있어요. 쓴 내용은 이 기기에 보관돼 있으니 연결되면 다시 올려 주세요.");
      return;
    }
    leavingRef.current = true; // 올리는 중엔 나갈 때 임시저장하지 않아요
    publishingRef.current = true;
    const backup = { title, content, isPrivate, photos, at: Date.now() };
    startPublish(async () => {
      try {
        // 임시저장이 끝나길 기다렸다가 그 초안을 올려요 (초안이 따로 남지 않게)
        while (saving.current) await saving.current;
        clearBackup(null, idRef.current, initial?.id ?? null);
        await publishDiary({ id: idRef.current, title, content, is_private: isPrivate, photos });
      } catch (e) {
        unstable_rethrow(e);
        writeBackup(idRef.current, backup);
        leavingRef.current = false;
        publishingRef.current = false;
        setError("올리지 못했어요. 잠시 뒤 다시 시도해 주세요.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 공개 범위 */}
      <div className="grid grid-cols-2 gap-1 rounded-full bg-white/80 p-1 ring-1 ring-brand-100">
        {[
          { v: false, label: `${josa(partnerName, "과/와")} 함께 보기`, Icon: Users },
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
        {isPrivate
          ? "나만 볼 수 있어요. 상대방에겐 보이지 않아요."
          : isDraftMode
            ? `올리면 ${partnerName}에게 알림이 가고 댓글을 달 수 있어요.`
            : initial?.is_private
              ? `저장하면 ${partnerName}도 볼 수 있고 알림이 가요.`
              : `${partnerName}도 볼 수 있어요. 수정할 때는 알림이 가지 않아요.`}
      </p>

      <div className="rounded-[28px] bg-white/90 p-5 shadow-soft ring-1 ring-brand-100/60">
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            touch();
          }}
          maxLength={MAX.title}
          placeholder="제목 (없어도 괜찮아요)"
          className="w-full bg-transparent text-xl font-bold text-stone-900 outline-none placeholder:text-stone-300"
        />
        <div className="my-3 h-px bg-brand-100" />
        <textarea
          ref={area}
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            touch();
          }}
          rows={14}
          // 글이 길어지면 칸도 길어져요. 안쪽에서 따로 움직이지 않아서 앞에 쓴 글을 보기 쉬워요.
          maxLength={MAX.diary}
          placeholder="오늘 하루는 어땠어?"
          className="block field-sizing-content min-h-56 w-full scroll-mb-44 resize-none bg-transparent text-[16px] leading-7 text-stone-700 outline-none placeholder:text-stone-300"
        />
        <div className="mt-2 border-t border-brand-100 pt-3">
          <PhotoPicker
            ref={picker}
            value={photos}
            onChange={(p) => {
              setPhotos(p);
              touch();
            }}
            onBusy={setUploading}
          />
        </div>
      </div>

      {restored && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
          저장이 안 됐던 내용을 이 기기에서 찾아서 불러왔어요.
        </p>
      )}
      {error && <p className="px-2 text-sm text-danger-600">{error}</p>}

      {leaving && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[2px] md:items-center" onClick={() => !leaveBusy && setLeaving(null)}>
          <div className="w-full max-w-sm rounded-[28px] bg-white p-6 shadow-soft" onClick={(e) => e.stopPropagation()}>
            <p className="text-center text-3xl">{isDraftMode ? "📝" : "✏️"}</p>
            <h2 className="mt-2 text-center text-lg font-bold text-stone-900">{isDraftMode ? "쓰던 일기를 저장할까요?" : "수정한 내용이 아직 저장 안 됐어요"}</h2>
            <p className="mt-1 text-center text-sm text-stone-500">
              {isDraftMode ? "임시저장하면 나중에 이어서 쓸 수 있어요." : "나가면 수정한 내용은 사라지고 원래 일기는 그대로예요."}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              {isDraftMode ? (
                <>
                  <Button type="button" size="lg" disabled={leaveBusy || uploading} onClick={() => leaveWith("save")}>
                    {leaveBusy ? "저장 중…" : uploading ? "사진 올리는 중…" : "임시저장하고 나가기"}
                  </Button>
                  <Button type="button" size="lg" variant="ghost" disabled={leaveBusy} onClick={() => leaveWith("discard")} className="!text-danger-600">
                    저장 안 하고 지우기
                  </Button>
                </>
              ) : (
                <Button type="button" size="lg" variant="danger" disabled={leaveBusy} onClick={() => leaveWith("drop")}>
                  수정한 내용 버리고 나가기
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
        <span className="flex min-w-0 flex-1 items-center gap-1 break-keep text-xs leading-4 text-stone-400">
          {isDraftMode ? (
            status === "saving" ? (
              "저장 중…"
            ) : status === "saved" ? (
              <>
                <Check className="size-3.5 shrink-0 text-emerald-500" /> {savedAt ? `${savedAt} 임시저장됨` : "임시저장됨"}
              </>
            ) : offline ? (
              "연결 끊김, 기기에 보관 중"
            ) : status === "error" ? (
              "저장하지 못했어요"
            ) : (
              "자동으로 임시저장돼요"
            )
          ) : (
            "수정 중"
          )}
        </span>
        <button
          type="button"
          aria-label="사진 넣기"
          disabled={photos.length >= 6}
          onClick={() => picker.current?.open()}
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-brand-500 active:bg-brand-50 disabled:opacity-30"
        >
          <ImagePlus className="size-5" />
        </button>
        {isDraftMode && (
          <Button type="button" variant="soft" size="sm" onClick={save} disabled={status === "saving"}>
            <CloudUpload className="size-4" /> 임시저장
          </Button>
        )}
        <Button type="button" size="sm" onClick={publish} disabled={publishing || uploading || !content.trim()}>
          {publishing ? "올리는 중…" : uploading ? "사진 올리는 중…" : isDraftMode ? "올리기" : "저장"}
        </Button>
      </div>
    </div>
  );
}
