import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase 실시간을 화면이 뜬 뒤에 이어요. 라이브러리가 커서(약 70KB) 첫 화면을 여는 파일에는 넣지 않고 따로 받아요.
 * 돌려준 함수를 부르면 끊어요. 아직 받는 중이었으면 잇지 않아요.
 */
export function listen(subscribe: (supabase: SupabaseClient) => RealtimeChannel[] | Promise<RealtimeChannel[]>): () => void {
  let stopped = false;
  let stop = () => {};
  import("@/lib/supabase/client")
    .then(async ({ createClient }) => {
      if (stopped) return;
      const supabase = createClient();
      const channels = await subscribe(supabase);
      stop = () => channels.forEach((c) => void supabase.removeChannel(c));
      if (stopped) stop();
    })
    .catch(() => {}); // 못 받으면 실시간만 없고 나머지는 그대로예요
  return () => {
    stopped = true;
    stop();
  };
}
