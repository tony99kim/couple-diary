import { BackupBox } from "@/components/backup-box";
import { Card, PageHeader } from "@/components/ui";

export default function BackupPage() {
  return (
    <>
      <PageHeader title="기록 내려받기" />
      <Card>
        <ul className="mb-4 flex list-disc flex-col gap-1.5 break-keep pl-5 text-sm leading-6 text-stone-600">
          <li>일기와 댓글, 기도, 질문 답, 위시, 일정과 사진을 파일 하나로 받아요.</li>
          <li>압축을 풀고 ‘기록.html’을 열면 인터넷 없이도 볼 수 있어요.</li>
          <li>마음과 챙김 달력, 쓰다 만 일기는 들어가지 않아요.</li>
          <li>받은 파일은 잠겨 있지 않으니, 다른 사람이 볼 수 있는 곳에는 두지 마세요.</li>
        </ul>
        <BackupBox />
      </Card>
    </>
  );
}
