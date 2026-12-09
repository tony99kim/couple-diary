import { createClient } from "@/lib/supabase/server";

// 사진을 우리 주소로 전달해요. 사진 파일 이름은 바뀌지 않으니 휴대폰에 1년 동안 저장해 둬요.
export async function GET(_req: Request, ctx: RouteContext<"/api/photo/[...path]">) {
  const { path } = await ctx.params;
  const key = path.join("/");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return new Response("Unauthorized", { status: 401 });

  const { data, error } = await supabase.storage.from("photos").download(key);
  if (error || !data) return new Response("Not found", { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": data.type || "image/webp",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
