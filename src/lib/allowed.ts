// 둘만 쓰는 앱이라, 환경변수 ALLOWED_EMAILS에 적힌 두 이메일만 들어올 수 있어요.
export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const allowed = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.toLowerCase());
}
