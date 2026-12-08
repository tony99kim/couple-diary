import { createDiary } from "@/app/actions";
import { DiaryForm } from "@/components/diary-form";
import { PageTitle } from "@/components/ui";

export default function NewDiary() {
  return (
    <>
      <PageTitle>✏️ 일기 쓰기</PageTitle>
      <DiaryForm action={createDiary} />
    </>
  );
}
