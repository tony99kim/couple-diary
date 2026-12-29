import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getAppInfo } from "@/lib/app-info";
import { CONSENT_VERSION } from "@/lib/consent";

export const metadata: Metadata = { title: "개인정보 처리방침 · 오늘의 우리" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-1.5 text-[15px] font-bold text-stone-900">{title}</h2>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}
const List = ({ items }: { items: ReactNode[] }) => (
  <ul className="flex list-disc flex-col gap-1 pl-5">
    {items.map((x, i) => (
      <li key={i}>{x}</li>
    ))}
  </ul>
);

// 내용은 앱이 실제로 하는 일과 맞아야 해요. 저장하는 것이나 맡기는 회사를 바꾸면 여기와 src/lib/consent.ts를 같이 고쳐요.
export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-md break-keep px-5 pb-16 pt-[max(1.5rem,env(safe-area-inset-top))] text-sm leading-6 text-stone-700 md:max-w-2xl md:pt-10">
      <Link href="/" className="text-sm font-semibold text-brand-600">오늘의 우리</Link>
      <h1 className="mb-1 mt-3 text-[26px] font-extrabold tracking-tight text-stone-900">개인정보 처리방침</h1>
      <p className="mb-6 text-stone-500">{CONSENT_VERSION.replaceAll("-", ". ")}.부터 적용해요.</p>
      <div className="flex flex-col gap-7">
        <Section title="1. 무엇을 왜 저장하나요">
          <List
            items={[
              <><b>가입과 로그인:</b> 이메일, 비밀번호(알아볼 수 없게 바꿔서 저장), 이름, 성별, 동의한 내용과 시각</>,
              <><b>설정에서 직접 넣었을 때만:</b> 생일(태어난 해는 안 넣어도 돼요. 연결된 상대에게도 보여요)</>,
              <><b>상대와 연결:</b> 초대 코드, 누구와 연결됐는지, 사귄 날</>,
              <><b>둘의 기록:</b> 일기, 댓글, 하트, 기도, 기분과 상태, 질문의 답, 이따 말해줄 얘기의 제목, 위시, 일정, 상대방 노트와 노트에 한 답, 올린 사진</>,
              <><b>챙김 달력의 월경과 컨디션 기록(따로 동의한 사람만):</b> 월경 시작일과 종료일, 월경량, 통증, 증상, 기분, 메모, 아침·점심·저녁의 몸, 소화, 심장 두근거림과 증상, 잠, 한 일과 하루가 빡빡했는지, 물, 카페인, 스트레스, 더위, 진료 받은 날, 약이 바뀐 것, 진료 때 물어볼 것, 보여 주기 설정</>,
              <><b>알림:</b> 알림을 켠 기기의 알림 주소와 암호화 키, 끈 알림 종류, 앱 안의 알림</>,
              <><b>의견:</b> 보낸 의견과 화면 캡처, 답장</>,
              <><b>저절로 생기는 것:</b> 접속한 시각, IP 주소, 브라우저 종류 같은 접속 기록. 고장과 부정 사용을 확인하는 데 써요</>,
            ]}
          />
          <p>광고에 쓰거나 팔지 않고, AI를 학습시키는 데 쓰지 않아요.</p>
        </Section>
        <Section title="2. 얼마나 보관하나요">
          <p>계정을 지울 때까지 보관하고, 계정을 지우면 바로 지워요.</p>
          <List
            items={[
              "월경과 컨디션 기록은 달력 맨 아래 ‘내 기록 모두 삭제’로 언제든 먼저 지울 수 있어요.",
              "초대 코드는 7일 뒤에 쓸 수 없게 돼요.",
              "커플 연결을 끊으면 함께 쓴 기록은 두 사람 모두에게 숨겨져요. 각자 계정을 지울 때 자기가 쓴 것이 지워져요.",
              "접속 기록은 아래 4번의 회사가 정한 기간 동안 남았다가 지워져요.",
            ]}
          />
        </Section>
        <Section title="3. 어떻게 지우나요">
          <p>앱의 설정 맨 아래 ‘계정 삭제’를 누르면 내가 쓴 글과 올린 사진을 데이터베이스와 사진 저장소에서 지우고, 되돌릴 수 없어요. 내 글에 달린 댓글과, 내가 만든 위시와 일정에 상대가 같이 적은 내용도 지워져요. 상대가 직접 만든 글은 상대의 기록으로 남아요.</p>
        </Section>
        <Section title="4. 맡기는 회사와 해외 이전">
          <p>다른 사람이나 회사에 개인정보를 제공하지 않아요. 다만 앱을 돌리는 데 필요한 일을 아래 회사에 맡겨요. 가입 계약을 지키는 데 꼭 필요한 위탁과 보관이라, 개인정보 보호법 제28조의8 제1항 제3호에 따라 여기에 알려요.</p>
          <List
            items={[
              <><b>Supabase Pte. Ltd.</b> (싱가포르, privacy@supabase.com): 로그인, 데이터베이스, 사진 저장. 1번의 모든 정보를 서울에 있는 서버에 저장해요. 회사가 해외에 있어서 관리하는 과정에서 해외에서 처리될 수 있어요.</>,
              <><b>Vercel Inc.</b> (미국, privacy@vercel.com): 앱 화면과 서버 운영. 앱을 쓸 때 오가는 정보와 접속 기록을 처리해요. 서버는 서울에 있고, 접속 기록은 해외에서 처리될 수 있어요.</>,
              <><b>Google, Apple, Microsoft, Mozilla</b> (미국): 휴대폰 알림 전달. 알림을 켠 사람만, 쓰는 브라우저를 만든 회사로 암호화한 알림이 가요.</>,
              <Suspense key="mail" fallback={<span>메일 전달 회사</span>}><MailCompany /></Suspense>,
            ]}
          />
          <p>앱을 쓸 때마다 암호화된 인터넷 연결로 보내고, 2번의 기간 동안 보관해요. 해외 이전을 원하지 않으면 알림을 끄거나 계정을 지우면 돼요. 앱을 돌리는 데 필요한 회사라서, 이전을 거부하면 앱을 쓸 수 없어요.</p>
        </Section>
        <Section title="5. 민감한 기록과 보이는 범위">
          <p>기도, 기분, 월경과 컨디션 기록에는 종교나 건강이 드러날 수 있어서 따로 동의를 받아요. 연결한 상대에게 보이는 것은 이렇게 정해져요.</p>
          <List
            items={[
              "기도, 기분, ‘함께 보기’ 일기는 상대에게 보여요. 보이고 싶지 않으면 쓰지 않거나, 일기는 ‘나만 보기’로 써 주세요.",
              "챙김 달력은 내가 켠 것만 보여요. 처음에 ‘나만 보기’를 고르거나 달력 아래쪽에서 언제든 끌 수 있어요. 기분, 월경량, 메모와 잠, 한 일, 물, 카페인, 스트레스, 더위, 진료 때 보여 줄 것은 늘 나만 봐요.",
              "‘나만 보기’ 일기는 상대에게 보이지 않아요. 상대방 노트는 ‘보여주기’로 고른 것만 보여요.",
              "다른 커플에게는 아무것도 보이지 않아요.",
            ]}
          />
        </Section>
        <Section title="6. 내 권리">
          <p>내 정보를 보고, 수정하고, 지우고, 처리를 멈춰 달라고 하거나 동의를 거둘 수 있어요. 대부분은 앱에서 바로 할 수 있고, 안 되는 것은 8번으로 연락해 주세요. 대리인이 요청할 때는 위임받았는지 확인해요.</p>
          <p>만 14세가 안 된 사람은 가입할 수 없어요. 알게 되면 계정을 지워요.</p>
        </Section>
        <Section title="7. 지키는 방법과 쿠키">
          <List
            items={[
              "커플마다 기록을 나누고, 데이터베이스에서 내 공간의 기록만 읽을 수 있게 막아요.",
              "인터넷으로 오가는 내용은 암호화해요.",
              "운영자 화면에는 가입한 사람 수와 받은 의견만 나와요. 운영자는 데이터베이스를 관리하는 권한이 있지만, 고장을 고치거나 요청을 처리하는 데 꼭 필요할 때만 기록을 봐요.",
              "로그인을 유지하는 데 쿠키를 써요. 브라우저 설정에서 막을 수 있지만, 막으면 로그인할 수 없어요. 광고나 추적 쿠키는 없어요.",
              "빠르게 열고 인터넷이 끊겨도 보이도록, 최근에 본 화면과 쓰던 글을 내 기기에 저장해요. 로그아웃하면 지워져요.",
            ]}
          />
        </Section>
        <Section title="8. 개인정보 보호책임자">
          <Suspense fallback={<p>불러오는 중…</p>}>
            <Contact />
          </Suspense>
          <p>도움이 더 필요하면 아래 기관에 물어볼 수 있어요.</p>
          <List
            items={[
              "개인정보침해신고센터: 118 (privacy.kisa.or.kr)",
              "개인정보분쟁조정위원회: 1833-6972 (www.kopico.go.kr)",
              "대검찰청: 1301 (www.spo.go.kr)",
              "경찰청: 182 (ecrm.police.go.kr)",
            ]}
          />
        </Section>
        <Section title="9. 바뀔 때">
          <p>내용이 바뀌면 적용하기 전에 이 화면에 알려요. 동의가 필요한 내용이면 다시 동의를 받아요.</p>
        </Section>
      </div>
    </main>
  );
}

async function MailCompany() {
  const { mail_company } = await getAppInfo();
  return mail_company ? (
    <><b>{mail_company}</b>: 가입 확인과 비밀번호 찾기 메일 전달. 이메일 주소와 확인 번호를 처리해요.</>
  ) : (
    <>지금은 메일을 보내지 않아요. 보내게 되면 맡기는 회사를 여기에 적어요.</>
  );
}

async function Contact() {
  const { contact_name, contact_email } = await getAppInfo();
  return (
    <p>
      {contact_name ?? "오늘의 우리 운영자"}
      {contact_email && <> · <a href={`mailto:${contact_email}`} className="text-brand-600 underline underline-offset-2">{contact_email}</a></>}
      <br />앱을 쓰고 있다면 설정의 ‘의견 보내기’로도 연락할 수 있어요.
    </p>
  );
}
