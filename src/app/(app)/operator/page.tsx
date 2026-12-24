import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPeople } from "@/lib/data";
import { FEEDBACK_COPY_TAG, type FeedbackRow } from "@/lib/feedback";
import { shortDate } from "@/lib/time";
import { CopyButton } from "@/components/copy-button";
import { FeedbackCard } from "@/components/feedback-card";
import { FeedbackStatus } from "@/components/feedback-status";
import { OperatorContact, OperatorMail, OperatorSignup, type OperatorInfo } from "@/components/operator-settings";
import { Empty, Loading, PageHeader } from "@/components/ui";

/** 운영자만 보는 화면. 다른 커플의 기록은 여기서도 보이지 않아요. */
export default function OperatorPage() {
  return (
    <>
      <PageHeader subtitle="나에게만 보여요" title="운영자 화면" />
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { supabase } = await getPeople();
  const [{ data: info, error }, { data: list, error: listError }] = await Promise.all([supabase.rpc("operator_info"), supabase.rpc("operator_feedback")]);
  if (error || listError) return <Empty emoji="🛠️" title="불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />;
  if (!info) notFound();
  const o = info as OperatorInfo;
  const rows = (list ?? []) as FeedbackRow[];
  const open = rows.filter((f) => f.status !== "done");
  const done = rows.filter((f) => f.status === "done");

  /** Claude에게 붙여넣기 좋은 한 줄 */
  const line = (f: FeedbackRow) =>
    `[${FEEDBACK_COPY_TAG[f.kind]}] ${f.content.replace(/\s*\n\s*/g, " / ")} (${shortDate(f.created_at)} ${f.name ?? "이름 없음"}${f.photos.length ? `, 사진 ${f.photos.length}장` : ""})`;
  const item = (f: FeedbackRow) => (
    <FeedbackCard key={f.id} item={f}>
      <div className="flex items-end justify-between gap-2">
        <FeedbackStatus id={f.id} status={f.status} />
        <CopyButton text={line(f)} />
      </div>
    </FeedbackCard>
  );

  return (
    <>
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-stone-500">받은 의견 {open.length > 0 && `${open.length}개`}</h2>
          {open.length > 0 && <CopyButton text={open.map((f, i) => `${i + 1}. ${line(f)}`).join("\n")} label="전체 복사" />}
        </div>
        {open.length === 0 ? <Empty emoji="💌" title="남은 의견이 없어요" /> : open.map(item)}
      </section>
      {done.length > 0 && (
        <details>
          <summary className="cursor-pointer px-1 text-sm font-bold text-stone-500">✅ 반영 완료 {done.length}개</summary>
          <div className="mt-2.5 flex flex-col gap-2.5">{done.map(item)}</div>
        </details>
      )}
      <OperatorSignup info={o} />
      <OperatorMail info={o} />
      <OperatorContact info={o} />
    </>
  );
}
