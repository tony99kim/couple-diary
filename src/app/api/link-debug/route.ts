// 임시 확인용 (미리보기 배포에서만, main에 넣지 않아요)
import { findLinkTitle, type Trace } from "@/lib/link-title";

export async function GET(req: Request) {
  const urls = new URL(req.url).searchParams.getAll("u").slice(0, 6);
  const out = [];
  for (const u of urls) {
    const trace: Trace = [];
    const title = await findLinkTitle(u, trace);
    out.push({ u, title, trace });
  }
  return Response.json(out);
}
