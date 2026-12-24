import { HeartHandshake } from "lucide-react";
import { LinkButton } from "@/components/ui";

export function InviteCard() {
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-400 to-brand-500 p-5 text-onbrand shadow-soft">
      <span className="pointer-events-none absolute -right-4 -top-6 text-[96px] opacity-20">💌</span>
      <p className="text-lg font-bold">아직 혼자예요</p>
      <p className="mt-1 text-sm text-onbrand/85">초대 코드로 이어지면 바로 둘만의 일기장이 열려요.</p>
      <LinkButton href="/connect" variant="soft" className="mt-4 bg-white text-brand-600">
        <HeartHandshake className="size-4" /> 상대와 연결하기
      </LinkButton>
    </section>
  );
}
