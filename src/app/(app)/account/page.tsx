import Link from "next/link";
import { DeleteAccount } from "@/components/delete-account";
import { Card, PageHeader } from "@/components/ui";

export default function AccountPage() {
  return (
    <>
      <PageHeader title="계정 삭제" />
      <Card>
        <ul className="mb-4 flex list-disc flex-col gap-1.5 break-keep pl-5 text-sm leading-6 text-stone-600">
          <li>내가 쓴 일기, 댓글, 기도, 마음, 답, 위시, 일정, 노트, 월경 기록과 올린 사진이 모두 지워져요.</li>
          <li>내 글에 상대가 남긴 댓글과 하트도 함께 지워져요.</li>
          <li>내가 만든 위시와 일정은 상대가 같이 적은 후기와 내용까지 지워져요. 상대가 직접 만든 것은 남아요.</li>
          <li>지운 것은 되돌릴 수 없어요.</li>
        </ul>
        <Link href="/backup" className="mb-2 block py-3 text-sm font-semibold text-brand-600">지우기 전에 기록 내려받기</Link>
        <DeleteAccount />
      </Card>
    </>
  );
}
