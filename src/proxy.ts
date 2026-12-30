import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// 모든 요청에서 로그인 세션을 갱신하고, 로그인 안 했으면 /login으로 보내요.
// (가입은 DB에서 app_config.signup_limit 명까지만 허용돼요: supabase/schema.sql)
export async function proxy(request: NextRequest) {
  // 100일 편지(/100)와 새해 편지(/2027)는 QR 코드로, 처리방침은 가입 전에도 여는 페이지라 그냥 통과시켜요
  if (["/100", "/2027", "/privacy"].includes(request.nextUrl.pathname)) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // getClaims는 로그인 토큰을 서버에서 바로 검증해요 (만료됐을 때만 Supabase에 다녀와요).
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? data.claims : null;

  const path = request.nextUrl.pathname;
  const isLoginPage = ["/login", "/signup", "/forgot"].some((p) => path.startsWith(p));
  const allowed = !!user;

  if (!allowed && !isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  if (allowed && isLoginPage) {
    const url = request.nextUrl.clone();
    // 이미 가입한 사람이 초대 링크를 열면 연결 화면으로
    url.pathname = url.searchParams.get("code") ? "/connect" : "/";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|manifest.webmanifest|icons/|fonts/|sw.js|offline.html|api/cron).*)",
  ],
};
