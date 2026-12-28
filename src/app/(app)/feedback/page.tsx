import { Suspense } from "react";
import { getMe } from "@/lib/data";
import type { FeedbackRow } from "@/lib/feedback";
import { deleteFeedback } from "@/app/actions";
import { FeedbackCard } from "@/components/feedback-card";
import { FeedbackForm } from "@/components/feedback-form";
import { ConfirmDelete } from "@/components/confirm-delete";
import { SafeForm } from "@/components/safe-form";
import { Empty, Loading, PageHeader } from "@/components/ui";

export default function FeedbackPage() {
  return (
    <>
      <PageHeader subtitle="더 좋은 우리 앱으로" title="의견 보내기" />
      <p className="-mt-3 break-keep text-sm leading-6 text-stone-500">앱을 만든 사람에게만 가요. 상대에게는 보이지 않아요.</p>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { user, supabase } = await getMe();
  const { data, error } = await supabase
    .from("feedback")
    .select("id, kind, content, photos, status, reply, created_at")
    .eq("author_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (data ?? []) as FeedbackRow[];
  return (
    <>
      <FeedbackForm />
      <section className="flex flex-col gap-2.5">
        <h2 className="px-1 text-sm font-bold text-stone-500">내가 보낸 의견 {rows.length > 0 && `${rows.length}개`}</h2>
        {error ? (
          <Empty emoji="💌" title="보낸 의견을 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
        ) : rows.length === 0 ? (
          <Empty emoji="💌" title="아직 보낸 의견이 없어요" desc="불편한 점이나 바라는 점을 편하게 남겨 주세요." />
        ) : (
          rows.map((f) => (
            <FeedbackCard key={f.id} item={f}>
              <SafeForm action={deleteFeedback} errorText="삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요." className="-mb-1 mt-1 flex flex-col items-end">
                <input type="hidden" name="id" value={f.id} />
                <ConfirmDelete look="icon" label="의견 삭제" title="보낸 의견을 삭제할까요?" desc="앱을 만든 사람도 더는 볼 수 없고, 되돌릴 수 없어요." />
              </SafeForm>
            </FeedbackCard>
          ))
        )}
      </section>
    </>
  );
}
