"use client";

import { useState, useTransition } from "react";
import { ChevronRight } from "lucide-react";
import { addTalk, deleteTalk, hearTalk, readTalkNotices, wantTalk } from "@/app/actions";
import { MAX, TALKS_MAX } from "@/lib/limits";
import { josa } from "@/lib/josa";
import { ConfirmDelete } from "@/components/confirm-delete";
import { NoteSheet } from "@/components/note-sheet";
import { Button, inputClass } from "@/components/ui";

export type Talk = { id: string; author_id: string; title: string; wanted_at: string | null };

/** 이따 말해줄게: 만나거나 통화할 때 할 얘기를 제목만 담아 둬요 */
export function TalkCard({ talks, me, partnerName }: { talks: Talk[]; me: string; partnerName: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [undo, setUndo] = useState<Talk | null>(null);
  const [pending, start] = useTransition();
  const mine = talks.filter((t) => t.author_id === me);
  const theirs = talks.filter((t) => t.author_id !== me);

  const run = (fn: () => Promise<unknown>, message: string) =>
    start(async () => {
      setError("");
      await fn().catch(() => setError(message));
    });
  const add = () => {
    const t = title.trim();
    if (!t || pending) return;
    run(async () => {
      if ((await addTalk(t)).full) return setError(`한 사람이 ${TALKS_MAX}개까지 담을 수 있어요. 말한 얘기를 먼저 정리해 주세요.`);
      setTitle("");
    }, "담지 못했어요. 잠시 뒤 다시 눌러 주세요.");
  };
  const heard = (t: Talk) =>
    run(async () => {
      if ((await hearTalk(t.id, true)).gone) return setError("그사이 지워진 얘기예요.");
      setUndo(t);
    }, "바꾸지 못했어요. 잠시 뒤 다시 눌러 주세요.");

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          readTalkNotices().catch(() => {});
        }}
        className="mt-3 flex w-full items-center gap-3 rounded-[24px] bg-white/90 px-4 py-3.5 text-left shadow-soft ring-1 ring-brand-100/60 transition active:scale-[0.98]"
      >
        <span className="text-2xl leading-none">🤫</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-stone-800">
            이따 말해줄게 {talks.length > 0 && <span className="text-brand-500">{talks.length}</span>}
          </span>
          <span className="mt-0.5 block truncate text-xs text-stone-500">
            {talks.length ? `${partnerName} ${theirs.length}개 · 나 ${mine.length}개` : "만나서 할 얘기를 제목만 적어 둬요"}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-stone-300" />
      </button>

      {open && (
        <NoteSheet
          title="이따 말해줄게"
          closeOnBackdrop={!title.trim()}
          onClose={() => {
            setOpen(false);
            setUndo(null);
            setError("");
          }}
        >
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <input aria-label="얘기 제목" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX.talk} placeholder="예: 오늘 회사에서 웃겼던 일" className={inputClass} />
            <Button size="sm" disabled={!title.trim() || pending}>
              담기
            </Button>
          </form>
          <p className="-mt-1 px-1 text-xs text-stone-500">제목은 {partnerName}에게도 보여요. 알림에는 제목이 나오지 않아요.</p>
          {error && (
            <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
              {error}
            </p>
          )}
          {undo && (
            <div role="status" className="flex items-center gap-2 rounded-2xl bg-stone-100 py-1.5 pl-4 pr-1.5 text-sm text-stone-600">
              <span className="min-w-0 flex-1 truncate">‘{undo.title}’ 얘기했어요</span>
              <Button
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() =>
                  run(async () => {
                    await hearTalk(undo.id, false);
                    setUndo(null);
                  }, "되돌리지 못했어요. 잠시 뒤 다시 눌러 주세요.")
                }
              >
                되돌리기
              </Button>
            </div>
          )}

          <Group title={`${josa(partnerName, "이/가")} 말해줄 얘기`} empty="아직 없어요">
            {theirs.map((t) => (
              <Row key={t.id} title={t.title}>
                <Button
                  size="sm"
                  variant="soft"
                  disabled={pending || !!t.wanted_at}
                  onClick={() =>
                    run(async () => {
                      if ((await wantTalk(t.id)).gone) setError("그사이 바뀐 얘기예요.");
                    }, "보내지 못했어요. 잠시 뒤 다시 눌러 주세요.")
                  }
                >
                  {t.wanted_at ? "궁금해했어요" : "궁금해!"}
                </Button>
                <Button size="sm" disabled={pending} onClick={() => heard(t)}>
                  들었어
                </Button>
              </Row>
            ))}
          </Group>
          <Group title="내가 말해줄 얘기" empty="아직 없어요">
            {mine.map((t) => (
              <Row key={t.id} title={t.title} note={t.wanted_at ? `${josa(partnerName, "이/가")} 궁금해해요 👀` : undefined}>
                <ConfirmDelete
                  look="icon"
                  label={`${t.title} 삭제`}
                  title="이 얘기를 삭제할까요?"
                  desc={`‘${t.title}’ 제목이 두 사람 목록에서 모두 사라져요.`}
                  disabled={pending}
                  onConfirm={() => run(() => deleteTalk(t.id), "삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요.")}
                />
                <Button size="sm" variant="soft" disabled={pending} onClick={() => heard(t)}>
                  말했어
                </Button>
              </Row>
            ))}
          </Group>
        </NoteSheet>
      )}
    </>
  );
}

function Group({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section>
      <h3 className="mb-1.5 px-1 text-xs font-bold text-stone-500">{title}</h3>
      {children.length ? <ul className="flex flex-col gap-2">{children}</ul> : <p className="px-1 text-sm text-stone-400">{empty}</p>}
    </section>
  );
}

function Row({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-end gap-2 rounded-2xl bg-brand-50/60 px-4 py-3">
      <div className="min-w-[8rem] flex-1">
        <p className="break-words text-[15px] font-semibold text-stone-800">{title}</p>
        {note && <p className="mt-0.5 text-xs font-semibold text-brand-600">{note}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">{children}</div>
    </li>
  );
}
