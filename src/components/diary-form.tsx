import { Button, inputClass } from "@/components/ui";

type Props = {
  action: (fd: FormData) => Promise<void>;
  diary?: { id: string; title: string | null; content: string; is_private: boolean };
};

export function DiaryForm({ action, diary }: Props) {
  return (
    <form action={action} className="flex flex-col gap-3">
      {diary && <input type="hidden" name="id" value={diary.id} />}
      <input name="title" defaultValue={diary?.title ?? ""} placeholder="제목 (없어도 돼요)" className={inputClass} />
      <textarea
        name="content"
        defaultValue={diary?.content ?? ""}
        required
        rows={12}
        placeholder="오늘 하루는 어땠어?"
        className={`${inputClass} resize-y leading-relaxed`}
      />
      <label className="flex items-center gap-2 text-sm text-stone-600">
        <input type="checkbox" name="is_private" defaultChecked={diary?.is_private} className="size-4 accent-rose-400" />
        🔒 나만 보기 (상대방에게 보이지 않아요)
      </label>
      <Button>{diary ? "수정하기" : "저장하기"}</Button>
    </form>
  );
}
