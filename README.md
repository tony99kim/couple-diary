# 우리 교환일기 💌

둘만 쓰는 교환일기 웹앱이에요. 휴대폰에서는 홈 화면에 추가해 앱처럼 쓰고, PC에서는 브라우저로 써요.

- Next.js 16 (App Router) + Tailwind CSS
- Supabase (로그인, DB, 사진 저장)
- Vercel (배포, 서울 리전 `icn1`)

## 계획

1. **뼈대** ✅ 두 사람만 로그인, PWA(홈 화면 설치), 배포
2. **교환일기**: 일기, 서로의 일기에 댓글, 나만 보는 비공개 일기
3. **오늘의 마음**: 하루 마무리 기도 한 줄, 지금 기분·상태, 밤 알림
4. **우리 위시리스트**: 가고 싶은 곳·먹고 싶은 음식(인스타 링크), 좋아하는 것·받고 싶은 선물

## 처음 설정하기

### 1. Supabase
1. [supabase.com](https://supabase.com)에 GitHub로 가입하고 **New project**를 만들어요. Region은 **Northeast Asia (Seoul)**.
2. **Authentication → Sign In / Providers**에서 **Allow new users to sign up**을 꺼요. (아무나 가입 못 하게)
3. **Authentication → Users → Add user → Create new user**로 두 사람 계정을 만들어요. **Auto Confirm User**를 체크해요.
4. **Project Settings → API Keys**에서 Project URL과 publishable key를 복사해 둬요.

### 2. Vercel
1. [vercel.com](https://vercel.com)에 GitHub로 가입하고 **Add New → Project**에서 이 저장소를 가져와요.
2. **Environment Variables**에 `.env.example`의 세 값을 넣어요.
3. **Deploy**를 누르면 끝이에요. 이후로는 GitHub에 올릴 때마다 자동 배포돼요.

### 3. 휴대폰에 설치
- **아이폰**: Safari로 주소를 열고 공유 버튼 → **홈 화면에 추가**
- **안드로이드**: Chrome으로 열고 메뉴 → **앱 설치** (또는 홈 화면에 추가)

## 로컬에서 실행

```bash
cp .env.example .env.local   # 값 채우기
npm install
npm run dev
```
