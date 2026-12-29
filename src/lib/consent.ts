/**
 * 동의받는 내용. 뜻이 달라지게 고치면 version도 바꿔요 (누가 어느 내용에 동의했는지 DB에 남아요).
 * 처리방침(/privacy)의 내용과 맞아야 해요.
 */
export const CONSENT_VERSION = "2026-12-30";

/** 컨디션 기록이 들어간 동의. 이 날짜부터의 동의가 있어야 DB에 저장돼요 (cycle_days의 규칙과 같은 날짜). */
export const BODY_CONSENT_FROM = "2026-12-30";

/** 챙김 달력의 동의는 하루에 두 번 바뀌어서 뒤에 번호가 붙어요. 글자 순서로 견줘요 (DB의 규칙도 똑같이). */
export const CYCLE_CONSENT_VERSION = "2026-12-30-2";
/** 진료 날과 진료 때 말할 것이 들어간 동의 (cycle_visits의 규칙과 같은 값) */
export const VISIT_CONSENT_FROM = "2026-12-30-2";

export type ConsentText = { title: string; rows: { label: string; text: string }[] };

export const SERVICE_CONSENT: ConsentText = {
  title: "개인정보 수집과 이용",
  rows: [
    { label: "쓰는 이유", text: "가입과 로그인, 상대와 연결, 둘의 기록 저장과 알림" },
    { label: "받는 것", text: "이메일, 비밀번호, 이름, 성별, 직접 쓴 글과 올린 사진, 알림을 켠 기기의 알림 주소" },
    { label: "보관 기간", text: "계정을 지울 때까지" },
    { label: "거부하면", text: "동의하지 않을 수 있지만, 가입은 할 수 없어요" },
  ],
};

export const SENSITIVE_CONSENT: ConsentText = {
  title: "기도와 마음 기록 (민감정보)",
  rows: [
    { label: "쓰는 이유", text: "기도와 기분을 기록하고 연결한 상대에게 보여 주기" },
    { label: "받는 것", text: "직접 쓴 기도, 기분과 상태. 종교나 건강이 드러날 수 있어서 따로 물어봐요" },
    { label: "보관 기간", text: "계정을 지울 때까지" },
    { label: "거부하면", text: "동의하지 않을 수 있지만, 이 앱의 기본 기능이라 가입은 할 수 없어요" },
  ],
};

export const CYCLE_CONSENT: ConsentText = {
  title: "월경과 컨디션 기록 (민감정보)",
  rows: [
    { label: "쓰는 이유", text: "다음 월경 예정일과 배란 예상일 계산, 예정일 알림, 내 컨디션 모아 보기, 진료 때 보여 줄 요약, 내가 고른 것만 상대에게 보여 주기" },
    { label: "받는 것", text: "월경 시작일과 종료일, 월경량, 통증, 증상, 기분, 메모. 아침·점심·저녁의 몸, 소화, 심장 두근거림과 증상, 잠, 한 일과 하루가 빡빡했는지, 물, 카페인, 스트레스, 더위. 진료 받은 날, 약이 바뀐 것, 진료 때 물어볼 것" },
    { label: "보관 기간", text: "‘내 기록 모두 삭제’를 누르거나 계정을 지울 때까지" },
    { label: "거부하면", text: "동의하지 않아도 다른 기능은 모두 그대로 쓸 수 있어요" },
  ],
};
