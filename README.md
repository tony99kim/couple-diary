# 오늘의 우리 💌

커플이 둘만 쓰는 교환일기 웹앱이에요. 커플마다 기록이 따로 나뉘어요. 휴대폰에서는 홈 화면에 추가해 앱처럼 쓰고, PC에서는 브라우저로 써요.

- Next.js 16 (App Router) + Tailwind CSS
- Supabase (로그인, DB, 사진 저장)
- Vercel (배포, 서울 리전 `icn1`)

## 계획

1. ✅ **뼈대**: 두 사람만 로그인, PWA(홈 화면 설치), 배포
2. ✅ **교환일기**: 일기, 서로의 일기에 댓글, 나만 보는 비공개 일기
3. ✅ **오늘의 마음**: 하루 마무리 기도 한 줄, 지금 기분·상태, 알림(새 일기·댓글·기도, 밤 9시 반 기도 알림)
4. ✅ **우리 위시리스트**: 가고 싶은 곳·먹고 싶은 것(인스타 링크, 다녀옴 체크), 받고 싶은 선물·좋아하는 것
5. ✅ **더하기**: 일기 사진(자동 압축), 하트 반응, 오늘의 도장, 데이트 추억 기록, 기분 2주 기록, 오늘의 질문, 다크 모드, 오프라인 화면

## 처음 설정하기

### 1. Supabase
1. [supabase.com](https://supabase.com)에 GitHub로 가입하고 **New project**를 만들어요. Region은 **Northeast Asia (Seoul)**.
2. **SQL Editor**에 [`supabase/schema.sql`](supabase/schema.sql) 내용을 통째로 붙여넣고 **Run**. (표와 권한이 만들어져요)
3. **Authentication → Sign In / Providers**에서 **Confirm email**을 꺼요. (가입하자마자 바로 들어가게)
4. **Project Settings → API Keys**에서 Project URL, publishable key, secret key를 복사해 둬요.
5. 앱 주소의 **/signup**에서 한 명이 가입하고 **설정 → 커플 연결**의 초대 링크를 보내면, 상대가 가입하면서 이어져요.

### 여러 커플이 쓰게 열기
1. **운영자 정하기**: SQL Editor에서 한 번 실행해요. 그 사람의 설정에 **운영자 화면**이 생겨요.
   ```sql
   insert into public.operators (user_id) select id from auth.users where email = '운영자 이메일' on conflict do nothing;
   ```
2. **메일**: Supabase 기본 메일은 팀에 속한 주소로만 가요. **Authentication → Emails → SMTP Settings**에 메일 서비스를 연결해요. 도메인이 없으면 Gmail로 시작할 수 있어요 (host `smtp.gmail.com`, port `465`, 아이디와 보내는 주소는 Gmail 주소, 비밀번호는 Google의 앱 비밀번호. 하루 500통까지).
   - **Confirm signup** 메일: 제목 `가입 확인 번호`, 내용은 [`confirm-signup.html`](supabase/templates/confirm-signup.html)
   - **Reset password** 메일: 제목 `비밀번호를 바꿀 번호`, 내용은 [`reset-password.html`](supabase/templates/reset-password.html)
   - 운영자 화면에서 시험 메일을 보내 보고, 오면 비밀번호 찾기를 켜요. 그다음 Supabase에서 **Confirm email**을 켜요.
3. **개인정보**: 운영자 화면에 보호책임자 연락처와 메일 회사를 적으면 `/privacy`에 나와요. 저장하는 것이나 맡기는 회사를 바꾸면 `src/app/privacy/page.tsx`와 `src/lib/consent.ts`를 같이 고쳐요.
4. **가입 인원**: 처음에는 두 명까지예요. 운영자 화면에서 인원을 늘리거나 제한 없이 열어요.

**새 표를 만들 때**: 함께 보는 표에는 `couple_id`와 권한을 꼭 넣어요. 규칙은 `supabase/schema.sql`의 "여러 커플이 쓸 수 있는 구조"에 있어요.

### 알림 키 만들기
```bash
npx web-push generate-vapid-keys
```
Public Key는 `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, Private Key는 `VAPID_PRIVATE_KEY`에 넣어요. `CRON_SECRET`은 아무 긴 문자열이면 돼요.

### 2. Vercel
1. [vercel.com](https://vercel.com)에 GitHub로 가입하고 **Add New → Project**에서 이 저장소를 가져와요.
2. **Environment Variables**에 `.env.example`의 값들을 채워 넣어요.
3. **Deploy**를 누르면 끝이에요. 이후로는 GitHub에 올릴 때마다 자동 배포돼요.
4. 환경변수를 나중에 추가하거나 바꿨다면 **Deployments → 최신 배포 ⋯ → Redeploy**로 다시 배포해야 적용돼요.

### 3. 휴대폰에 설치
- **아이폰**: Safari로 주소를 열고 공유 버튼 → **홈 화면에 추가**
- **안드로이드**: Chrome으로 열고 메뉴 → **앱 설치** (또는 홈 화면에 추가)
- 설치한 앱의 **설정 → 알림 켜기**를 누르면 알림을 받아요. (아이폰은 iOS 16.4 이상, 홈 화면에 설치한 앱에서만 돼요)

## 로컬에서 실행

```bash
cp .env.example .env.local   # 값 채우기
npm install
npm run dev
```

## 검사

```bash
npm test            # 나만 보기 일기·노트·사진이 상대나 다른 커플에게 안 보이는지 (schema.sql을 실제로 실행해요)
npm run typecheck
npm run lint
```
PR을 올리면 GitHub이 셋 다 자동으로 돌려요. 새 표나 공개 규칙을 만들면 `tests/privacy.test.mts`에 검사를 하나 더해 주세요.
