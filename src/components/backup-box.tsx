"use client";

import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui";
import { backupHtml, backupPhotoName, backupPhotos, type Backup } from "@/lib/backup";
import { photoSrc } from "@/lib/photo-path";

type State = { step: "idle" | "failed" } | { step: "busy"; done: number; total: number } | { step: "ready"; url: string; name: string; missed: number };

/** 기록과 사진을 이 기기에서 압축 파일 하나로 묶어요. 서버에는 파일을 남기지 않아요. */
export function BackupBox() {
  const [onlyMe, setOnlyMe] = useState(true);
  const [state, setState] = useState<State>({ step: "idle" });
  const alive = useRef(true);
  const made = useRef<string | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (made.current) URL.revokeObjectURL(made.current);
    };
  }, []);

  const run = async () => {
    setState({ step: "busy", done: 0, total: 0 });
    try {
      const res = await fetch(`/api/backup${onlyMe ? "?only_me=1" : ""}`);
      if (!res.ok || res.redirected) throw new Error("backup");
      const backup = (await res.json()) as Backup;
      const photos = backupPhotos(backup);
      const { Zip, ZipPassThrough, strToU8 } = await import("fflate");
      const chunks: Uint8Array<ArrayBuffer>[] = [];
      let broken: Error | null = null;
      const zip = new Zip((err, chunk) => {
        if (err) broken = err;
        else chunks.push(chunk as Uint8Array<ArrayBuffer>);
      });
      const add = (name: string, data: Uint8Array) => {
        const file = new ZipPassThrough(name);
        zip.add(file);
        file.push(data, true);
      };
      add("기록.html", strToU8(backupHtml(backup)));
      add("기록.json", strToU8(JSON.stringify(backup, null, 2)));
      let missed = 0;
      for (const [i, path] of photos.entries()) {
        if (!alive.current) return;
        setState({ step: "busy", done: i, total: photos.length });
        const photo = await fetch(photoSrc(path)).catch(() => null);
        if (photo?.ok && !photo.redirected) add(backupPhotoName(path), new Uint8Array(await photo.arrayBuffer()));
        else missed++;
      }
      zip.end();
      if (broken) throw broken;
      if (!alive.current) return;
      if (made.current) URL.revokeObjectURL(made.current);
      const url = URL.createObjectURL(new Blob(chunks, { type: "application/zip" }));
      made.current = url;
      const name = `오늘의우리-${backup.made}.zip`;
      setState({ step: "ready", url, name, missed });
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
    } catch {
      if (alive.current) setState({ step: "failed" });
    }
  };

  const busy = state.step === "busy";
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-3 rounded-2xl bg-brand-50/60 px-4 py-3 text-sm font-semibold text-stone-700">
        <input type="checkbox" checked={onlyMe} disabled={busy} onChange={(e) => setOnlyMe(e.target.checked)} className="size-5 accent-brand-500" />
        나만 보는 일기와 내 노트도 넣기
      </label>
      <Button type="button" size="lg" disabled={busy} onClick={run}>
        <Download className="size-5" />
        {!busy ? "내려받기" : state.total > 0 ? `사진 담는 중… ${state.done + 1}/${state.total}` : "기록 모으는 중…"}
      </Button>
      {busy && <p className="px-1 text-xs text-stone-500">다 될 때까지 이 화면을 열어 두세요.</p>}
      {state.step === "failed" && <p role="alert" className="px-1 text-sm text-danger-600">내려받지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.</p>}
      {state.step === "ready" && (
        <div role="status" className="flex flex-col gap-1 px-1 text-sm leading-6 text-stone-600">
          {state.missed > 0 && <p className="text-danger-600">사진 {state.missed}장은 받지 못했어요. 다시 내려받으면 될 수 있어요.</p>}
          <p>
            파일을 만들었어요. 저장되지 않았으면{" "}
            <a href={state.url} download={state.name} className="font-semibold text-brand-600 underline underline-offset-4">
              여기를 눌러 주세요
            </a>
          </p>
        </div>
      )}
    </div>
  );
}
