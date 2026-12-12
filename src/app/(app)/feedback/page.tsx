import { Suspense } from "react";
import { Trash2 } from "lucide-react";
import { getPeople, displayName } from "@/lib/data";
import { photoUrl } from "@/lib/photos";
import { FEEDBACK_COPY_TAG, FEEDBACK_KIND_LABELS, type FeedbackKind, type FeedbackStatusValue } from "@/lib/feedback";
import { deleteFeedback } from "@/app/actions";
import { FeedbackForm } from "@/components/feedback-form";
import { FeedbackStatus } from "@/components/feedback-status";
import { CopyButton } from "@/components/copy-button";
import { PhotoGrid } from "@/components/photo-grid";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Badge, Card, Empty, Loading, PageHeader } from "@/components/ui";

export default function FeedbackPage() {
  return (
    <>
      <PageHeader subtitle="더 좋은 우리 앱으로" title="의견 보내기" />
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

type Row = {
  id: string;
  author_id: string;
  kind: FeedbackKind;
  content: string;
  photos: string[];
  status: FeedbackStatusValue;
  reply: string | null;
  created_at: string;
};

const STATUS = {
  new: { label: "접수됨", tone: "stone" },
  doing: { label: "🔧 고치는 중", tone: "amber" },
  done: { label: "✅ 반영 완료", tone: "brand" },
} as const;

const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" }).format(new Date(iso)).replace(/\.\s?/g, "/").replace(/\/$/, "");

async function Content() {
  const { user, me, partner, supabase } = await getPeople();
  const { data } = await supabase
    .from("feedback")
    .select("id, author_id, kind, content, photos, status, reply, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (data ?? []) as Row[];
  const nameOf = (id: string) => (id === user.id ? displayName(me) : displayName(partner));

  /** 저한테(Claude) 붙여넣기 좋은 한 줄 */
  const line = (f: Row) =>
    `[${FEEDBACK_COPY_TAG[f.kind]}] ${f.content.replace(/\s*\n\s*/g, " / ")} (${shortDate(f.created_at)} ${nameOf(f.author_id)}${f.photos.length ? `, 사진 ${f.photos.length}장` : ""})`;

  const open = rows.filter((f) => f.status !== "done");
  const done = rows.filter((f) => f.status === "done");
  const allText = open.map((f, i) => `${i + 1}. ${line(f)}`).join("\n");

  const item = (f: Row) => (
    <Card key={f.id} className="p-4">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <Badge tone="stone">{FEEDBACK_KIND_LABELS[f.kind]}</Badge>
        <Badge tone={STATUS[f.status].tone}>{STATUS[f.status].label}</Badge>
        <span className="ml-auto text-[11px] text-stone-400">
          {nameOf(f.author_id)} · {shortDate(f.created_at)}
        </span>
      </div>
      <p className="whitespace-pre-wrap text-[15px] leading-6 text-stone-800">{f.content}</p>
      {f.photos.length > 0 && <PhotoGrid className="mt-3" urls={f.photos.map(photoUrl)} />}
      {f.reply && (
        <p className="mt-3 rounded-2xl bg-brand-50/70 px-3.5 py-2.5 text-sm text-stone-700">
          <span className="font-semibold text-brand-600">답장</span> {f.reply}
        </p>
      )}
      <div className="flex items-end justify-between gap-2">
        <FeedbackStatus id={f.id} status={f.status} />
        <div className="mt-3 flex items-center gap-1">
          <CopyButton text={line(f)} />
          {f.author_id === user.id && (
            <form action={deleteFeedback}>
              <input type="hidden" name="id" value={f.id} />
              <ConfirmDelete label={<Trash2 className="size-4" />} confirmLabel="삭제?" className="p-1.5 text-xs text-stone-300" />
            </form>
          )}
        </div>
      </div>
    </Card>
  );

  return (
    <>
      <FeedbackForm partnerName={partner ? displayName(partner) : "상대방"} />

      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-stone-500">아직 반영 안 된 의견 {open.length > 0 && `${open.length}개`}</h2>
          {open.length > 0 && <CopyButton text={allText} label="전체 복사" />}
        </div>
        {open.length === 0 ? <Empty emoji="💌" title="쌓인 의견이 없어요" desc="불편한 점이나 바라는 점을 편하게 남겨 주세요." /> : open.map(item)}
      </section>

      {done.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="px-1 text-sm font-bold text-stone-500">✅ 반영 완료</h2>
          {done.map(item)}
        </section>
      )}
    </>
  );
}
