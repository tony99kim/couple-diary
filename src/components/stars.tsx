/** 별점 보기 (1~5) */
export function Stars({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex items-center text-sm leading-none tracking-tight ${className}`} aria-label={`별점 ${value}점`}>
      <span className="text-amber-400">{"★".repeat(value)}</span>
      <span className="text-stone-200">{"★".repeat(Math.max(0, 5 - value))}</span>
    </span>
  );
}
