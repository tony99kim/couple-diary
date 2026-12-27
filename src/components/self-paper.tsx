import { ExternalLink } from "lucide-react";
import { cx } from "@/components/ui";
import { linkLabel } from "@/lib/link-label";
import { pullLinks, type SelfPage } from "@/lib/notes";

/** 나에 대해 적은 글 한 장의 내용: 그림, 묶음, 제목, 글. 내 화면과 상대 화면이 같이 써요. */
export function SelfPaper({ page, clamp }: { page: SelfPage; clamp?: boolean }) {
  const { title, emoji, topic, content } = page;
  return (
    <span className="flex items-start gap-3">
      {emoji && <span className="shrink-0 text-2xl leading-8">{emoji}</span>}
      <span className="min-w-0 flex-1">
        {topic && <span className="mb-0.5 block text-xs font-semibold text-brand-600">{topic}</span>}
        {title && <span className="block break-words text-base font-bold leading-7 text-stone-900">{title}</span>}
        {content && <span className={cx("block whitespace-pre-wrap break-words text-[15px] leading-6 text-stone-800", clamp && "line-clamp-6")}>{content}</span>}
      </span>
    </span>
  );
}

/** 글 속 링크를 누를 수 있게 따로 */
export function SelfLinks({ content }: { content: string }) {
  const { links } = pullLinks(content);
  if (links.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {links.map((u) => (
        <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 rounded-full bg-white/80 px-3 py-1.5 text-xs font-semibold text-brand-600 ring-1 ring-brand-100">
          <ExternalLink className="size-3 shrink-0" /> <span className="truncate">{linkLabel(u)}</span>
        </a>
      ))}
    </div>
  );
}
