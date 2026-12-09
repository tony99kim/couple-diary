import { createClient } from "@/lib/supabase/server";
import { thumbPath } from "@/lib/photo-path";

// 사진을 우리 주소로 전달해요. 사진 파일 이름은 바뀌지 않으니 휴대폰에 1년 동안 저장해 둬요.
export async function GET(req: Request, ctx: RouteContext<"/api/photo/[...path]">) {
  const { path } = await ctx.params;
  const key = path.join("/");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return new Response("Unauthorized", { status: 401 });

  const wantThumb = new URL(req.url).searchParams.get("s") === "thumb";
  const bucket = supabase.storage.from("photos");
  let { data, error } = wantThumb ? await bucket.download(thumbPath(key)) : await bucket.download(key);
  // 예전 사진은 미리보기가 없어서 원본을 보내요
  if (wantThumb && (error || !data)) ({ data, error } = await bucket.download(key));
  if (error || !data) return new Response("Not found", { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": data.type || "image/webp",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
