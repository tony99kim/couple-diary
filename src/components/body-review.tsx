import { Card, cx } from "@/components/ui";
import { SLOTS, sleepText, type BodyReview } from "@/lib/body";
import { monthDay } from "@/lib/cycle";

/** 힘든 정도의 색: 월경(분홍)과 헷갈리지 않게 보라 한 색으로, 진할수록 힘든 때 (globals.css의 body-*) */
export const LEVELS = [
  { cls: "bg-stone-200", label: "괜찮음" },
  { cls: "bg-body-300", label: "조금 힘듦" },
  { cls: "bg-body-700", label: "많이 힘듦" },
] as const;
export const NONE = "bg-transparent ring-1 ring-inset ring-stone-200";

const shadeOf = (v: number) => (v === 0 ? "bg-stone-100 text-stone-500" : v > 0.66 ? "bg-body-700 text-onbody" : v > 0.33 ? "bg-body-500 text-onbody" : "bg-body-100 text-stone-800");

/** 돌아보기의 컨디션: 적은 것만 세고, 무엇 때문이라고 말하지 않아요. */
export function BodyReviewView({ review: r }: { review: BodyReview }) {
  if (!r.days) return null;
  const most = Math.max(...r.symptoms.flatMap((s) => s.counts), 1);
  const shade = (n: number) => shadeOf(n / most);
  return (
    <>
      <Card>
        <h2 className="text-[15px] font-bold text-stone-800">아침·점심·저녁</h2>
        <p className="mt-0.5 break-keep text-xs leading-5 text-stone-500">최근 5주예요. 세로 한 줄이 하루이고, 진할수록 힘들었던 때예요.</p>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-stone-500">
          {[...LEVELS, { cls: NONE, label: "안 적음" }, { cls: "bg-brand-500", label: "월경 기간" }].map((l) => (
            <span key={l.label} className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={cx("size-3 rounded", l.cls)} /> {l.label}
            </span>
          ))}
        </div>
        <div aria-hidden className="mt-4 flex flex-col gap-1.5">
          <Strip>{r.strip.map((d) => <span key={d.day} className={cx("h-1.5 rounded-full", d.period && "bg-brand-500")} />)}</Strip>
          {SLOTS.map((s, i) => (
            <Strip key={s.key} label={s.label}>
              {r.strip.map((d) => {
                const v = d.levels[i];
                return <span key={d.day} className={cx("h-6 rounded-[3px]", v === null ? NONE : LEVELS[v].cls)} />;
              })}
            </Strip>
          ))}
          <p className="flex justify-between pl-10 text-xs text-stone-500">
            <span>{monthDay(r.strip[0].day)}</span>
            <span>오늘</span>
          </p>
        </div>
        <h3 className="mb-1.5 mt-4 text-sm font-semibold text-stone-800">고른 기간에 힘들었던 날</h3>
        {SLOTS.map((s, i) => r.hard[i].of > 0 && <Bar key={s.key} label={s.label} ratio={r.hard[i].days / r.hard[i].of} text={`${r.hard[i].of}일 중 ${r.hard[i].days}일`} />)}
      </Card>

      {r.symptoms.length > 0 && (
        <Card>
          <h2 className="text-[15px] font-bold text-stone-800">언제 어떤 증상이 있었는지</h2>
          <table className="-mx-1 mt-2 w-[calc(100%+0.5rem)] table-fixed border-separate border-spacing-1 text-sm">
            <thead>
              <tr className="text-xs text-stone-500">
                <th className="w-[32%]">
                  <span className="sr-only">증상</span>
                </th>
                {SLOTS.map((s) => (
                  <th key={s.key} scope="col" className="py-1 font-semibold">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.symptoms.map((s) => (
                <tr key={s.name}>
                  <th scope="row" className="whitespace-nowrap text-left font-semibold text-stone-800">
                    {s.name}
                  </th>
                  {s.counts.map((n, i) => (
                    <td key={SLOTS[i].key} className={cx("rounded-xl py-2 text-center font-semibold", shade(n))}>
                      {n ? `${n}일` : <span aria-label="없음">–</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {(r.sleep || r.factors.length > 0) && (
        <Card>
          <h2 className="text-[15px] font-bold text-stone-800">힘든 날에 함께 적은 것</h2>
          <p className="mt-0.5 break-keep text-xs leading-5 text-stone-500">‘많이 힘들어요’가 한 번이라도 있던 날과 다른 날을 나란히 봐요.</p>
          {r.sleep && (
            <Pair label="평균 수면 시간">
              <Bar label="힘든 날" ratio={r.sleep.bad / 720} text={sleepText(r.sleep.bad)} />
              <Bar label="다른 날" ratio={r.sleep.other / 720} text={sleepText(r.sleep.other)} soft />
            </Pair>
          )}
          {r.factors.map((f) => (
            <Pair key={f.label} label={f.label}>
              <Bar label="힘든 날" ratio={f.bad.days / f.bad.of} text={`${f.bad.of}일 중 ${f.bad.days}일`} />
              <Bar label="다른 날" ratio={f.other.days / f.other.of} text={`${f.other.of}일 중 ${f.other.days}일`} soft />
            </Pair>
          ))}
          <p className="mt-4 break-keep text-xs leading-5 text-stone-500">함께 있었던 날을 센 것이라, 꼭 그것 때문이라는 뜻은 아니에요.</p>
        </Card>
      )}

      {r.plans.length > 0 && (
        <Card>
          <h2 className="text-[15px] font-bold text-stone-800">한 일과 그다음 날</h2>
          <p className="mt-0.5 break-keep text-xs leading-5 text-stone-500">‘많이 힘들어요’가 한 번이라도 있던 날을 세어요. 다음 날에 힘든 때도 있어서 같이 봐요. 두 번부터 나와요.</p>
          <table className="-mx-1 mt-2 w-[calc(100%+0.5rem)] table-fixed border-separate border-spacing-1 text-sm">
            <thead>
              <tr className="text-xs text-stone-500">
                <th className="w-[38%]">
                  <span className="sr-only">한 일</span>
                </th>
                <th scope="col" className="py-1 font-semibold">
                  그날
                </th>
                <th scope="col" className="py-1 font-semibold">
                  다음 날
                </th>
              </tr>
            </thead>
            <tbody>
              {r.plans.map((p) => (
                <tr key={p.label}>
                  <th scope="row" className="break-keep text-left font-semibold leading-5 text-stone-800">
                    {p.label}
                  </th>
                  {[p.same, p.next].map((s, i) => (
                    <td key={i} className={cx("whitespace-nowrap rounded-xl py-2 text-center text-[13px] font-semibold", s.of < 3 ? "bg-stone-100 text-stone-600" : shadeOf(s.days / s.of))}>
                      {s.of ? `${s.of}일 중 ${s.days}일` : "안 적음"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 break-keep text-xs leading-5 text-stone-500">함께 있었던 날을 센 것이라, 꼭 그 일 때문이라는 뜻은 아니에요.</p>
        </Card>
      )}
    </>
  );
}

function Strip({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center">
      <span className="w-10 shrink-0 text-[13px] font-semibold text-stone-700">{label}</span>
      <span className="grid min-w-0 flex-1 gap-0.5" style={{ gridTemplateColumns: "repeat(35, minmax(0, 1fr))" }}>
        {children}
      </span>
    </div>
  );
}

function Pair({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <h3 className="mb-1 text-sm font-semibold text-stone-800">{label}</h3>
      {children}
    </div>
  );
}

function Bar({ label, ratio, text, soft }: { label: string; ratio: number; text: string; soft?: boolean }) {
  return (
    <p className="flex items-center gap-2 py-0.5 text-xs text-stone-600">
      <span className="w-12 shrink-0">{label}</span>
      <span aria-hidden className="h-2.5 min-w-0 flex-1 overflow-hidden rounded bg-stone-100">
        <span className={cx("block h-full rounded", soft ? "bg-stone-400" : "bg-body-500")} style={{ width: `${Math.min(1, ratio) * 100}%` }} />
      </span>
      <span className="w-20 shrink-0 text-right">{text}</span>
    </p>
  );
}
