"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEventHandler, type PointerEventHandler, type TouchEventHandler } from "react";
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, Eye, EyeOff, GripVertical, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { saveWishTabs } from "@/app/actions";
import { NoteSheet } from "@/components/note-sheet";
import { holdClass } from "@/lib/use-long-press";
import { Button, cx, inputClass } from "@/components/ui";
import { CUSTOM_KINDS_MAX, WISH_EMOJIS, WISH_FORMS, WISH_FORM_KEYS, WISH_LABEL_MAX, isCustomWishKind, toPickForm, type WishTab } from "@/lib/wish";

type Picking = "emoji" | "form";
const newKey = () => `c_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;

/** 위시 화면 오른쪽 위의 "분류" 버튼 */
const kindsButton = "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/90 px-4 py-2.5 text-sm font-semibold text-stone-500 ring-1 ring-brand-100 active:scale-[0.97]";

/** 불러오는 동안의 같은 모양 */
export function WishKindsStill() {
  return (
    <span aria-hidden className={kindsButton}>
      <SlidersHorizontal className="size-4" /> 분류
    </span>
  );
}

export function WishKindsButton({ tabs }: { tabs: WishTab[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={kindsButton}
      >
        <SlidersHorizontal className="size-4" /> 분류
      </button>
      {open && <WishKinds tabs={tabs} onClose={() => setOpen(false)} />}
    </>
  );
}

/** 위시 분류의 순서를 바꾸고 숨기고(나에게만), 새 분류를 만드는(둘 다에게) 창 */
function WishKinds({ tabs, onClose }: { tabs: WishTab[]; onClose: () => void }) {
  // 연 뒤에 화면이 새로 그려져도, 열 때 본 목록과 달라진 것만 저장해요
  const [opened] = useState(tabs);
  const [items, setItems] = useState(tabs);
  // 펼쳐 둔 고르기 칸 (한 번에 하나)
  const [picking, setPicking] = useState<{ key: string; what: Picking } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();
  const sensors = useSensors(
    // 손잡이는 바로 끌리고(PointerSensor), 나머지 자리는 꾹 눌러야 끌려요(TouchSensor). 아래 Row에서 나눠 달아요.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const changed = JSON.stringify(items) !== JSON.stringify(opened);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  const patch = (key: string, p: Partial<WishTab>) => {
    setError(null);
    setItems((list) => list.map((k) => (k.key === key ? { ...k, ...p } : k)));
  };
  const close = () => {
    if (pending) return;
    if (changed && !armed) setArmed(true);
    else onClose();
  };
  const create = () => {
    const key = newKey();
    setError(null);
    // 새 분류는 형식부터 고르게 펼쳐 둬요
    setPicking({ key, what: "form" });
    setItems((list) => [...list, { key, label: "", emoji: WISH_EMOJIS[0], hidden: false, form: "todo" }]);
  };
  const save = () => {
    const next = items.map((k) => ({ ...k, label: k.label.trim() }));
    if (next.some((k) => !k.label)) return setError("분류의 이름을 적어 주세요.");
    if (new Set(next.map((k) => k.label)).size < next.length) return setError("이름이 같은 분류가 있어요. 하나를 다르게 적어 주세요.");
    if (next.every((k) => k.hidden)) return setError("분류를 하나는 보이게 해 주세요.");
    setError(null);
    const before = new Map(opened.map((k) => [k.key, k]));
    const removed = opened.filter((k) => !next.some((n) => n.key === k.key));
    const row = ({ key, label, emoji, form }: WishTab) => ({ key, label, emoji, form: toPickForm(form) });
    start(async () => {
      const res = await saveWishTabs({
        tabs: next.map(({ key, hidden }) => ({ key, hidden })),
        added: next.filter((k) => !before.has(k.key)).map(row),
        changed: next
          .filter((k) => {
            const old = before.get(k.key);
            return old && (old.label !== k.label || old.emoji !== k.emoji || old.form !== k.form);
          })
          .map(row),
        removed: removed.map((k) => k.key),
      }).catch(() => ({ ok: false, reason: "failed" }));
      if (res.ok) return onClose();
      if (res.reason === "used") {
        // 지우려던 분류를 있던 자리로 되돌려요
        setItems((list) => removed.reduce((all, k) => all.toSpliced(opened.indexOf(k), 0, k), list));
        setError(`위시가 담긴 분류는 지울 수 없어요 (${removed.map((k) => k.label).join(", ")}). 위시를 먼저 지우거나, 분류를 숨겨 주세요.`);
      } else if (res.reason === "full") setError(`새 분류는 ${CUSTOM_KINDS_MAX}개까지 만들 수 있어요.`);
      else setError("저장하지 못했어요. 바꾼 건 그대로 있으니 다시 눌러 주세요.");
    });
  };

  return (
    <NoteSheet title="위시 분류" onClose={close} closeOnBackdrop={!changed}>
      <p className="break-keep text-xs leading-5 text-stone-500">순서와 숨기기는 내 화면만 바뀌어요. 새로 만든 분류의 이름, 그림, 형식은 두 사람에게 똑같이 보여요. 형식을 바꿔도 담아 둔 건 그대로예요.</p>
      <DndContext
        id="wish-kinds"
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[({ transform }) => ({ ...transform, x: 0 })]}
        accessibility={{ screenReaderInstructions: { draggable: "스페이스를 누르면 분류를 집고, 방향키로 옮긴 뒤 스페이스로 내려놓아요." } }}
        onDragStart={() => {
          navigator.vibrate?.(15);
          setPicking(null);
        }}
        onDragEnd={({ active, over }) => {
          if (!over || active.id === over.id) return;
          setItems((list) =>
            arrayMove(
              list,
              list.findIndex((k) => k.key === active.id),
              list.findIndex((k) => k.key === over.id),
            ),
          );
        }}
      >
        <SortableContext items={items.map((k) => k.key)} strategy={verticalListSortingStrategy}>
          <ul className="flex flex-col gap-1">
            {items.map((k) => (
              <Row
                key={k.key}
                item={k}
                picking={picking?.key === k.key ? picking.what : null}
                onPick={(what) => setPicking((p) => (p?.key === k.key && p.what === what ? null : { key: k.key, what }))}
                onPatch={(p) => patch(k.key, p)}
                onRemove={() => {
                  setError(null);
                  setItems((list) => list.filter((x) => x.key !== k.key));
                }}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {items.filter((k) => isCustomWishKind(k.key)).length < CUSTOM_KINDS_MAX && (
        <Button variant="soft" size="sm" onClick={create} className="self-start">
          <Plus className="size-4" /> 새 분류
        </Button>
      )}
      <div className="sticky -bottom-5 -mx-5 -mb-5 flex items-center justify-between gap-3 bg-white px-5 pb-5 pt-2">
        <p role="alert" className="min-w-0 break-keep text-xs font-semibold leading-5 text-danger-600">
          {armed ? "저장하지 않았어요. 버리려면 X를 한 번 더 눌러 주세요." : error}
        </p>
        <Button size="sm" disabled={pending || !changed} onClick={save}>
          {pending ? "저장 중…" : "저장"}
        </Button>
      </div>
    </NoteSheet>
  );
}

type RowProps = {
  item: WishTab;
  picking: Picking | null;
  onPick: (what: Picking) => void;
  onPatch: (p: Partial<WishTab>) => void;
  onRemove: () => void;
};

function Row({ item: k, picking, onPick, onPatch, onRemove }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: k.key });
  const custom = isCustomWishKind(k.key);
  const form = toPickForm(k.form);
  const name = k.label || "새 분류";
  const nameBox = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // 아래쪽 분류를 펼치면 고르는 칸이 화면 밖에 있을 수 있어요
  useEffect(() => {
    if (picking) panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [picking]);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onTouchStart={listeners?.onTouchStart as TouchEventHandler | undefined}
      className={cx("rounded-2xl bg-white", holdClass, isDragging && "relative z-10 shadow-soft ring-2 ring-brand-300")}
    >
      <div className="flex items-center gap-1">
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          onPointerDown={listeners?.onPointerDown as PointerEventHandler | undefined}
          onKeyDown={listeners?.onKeyDown as KeyboardEventHandler | undefined}
          onTouchStart={(e) => e.stopPropagation()}
          aria-label={`${name} 순서 옮기기`}
          className="-ml-2 flex h-11 w-8 shrink-0 touch-none items-center justify-center text-stone-300"
        >
          <GripVertical className="size-5" />
        </button>
        {custom ? (
          <>
            <button
              type="button"
              aria-label={`${name} 그림 바꾸기`}
              aria-expanded={picking === "emoji"}
              onClick={() => onPick("emoji")}
              className={cx("flex size-11 shrink-0 items-center justify-center rounded-2xl text-lg", picking === "emoji" ? "bg-brand-100" : "bg-brand-50")}
            >
              <span className={cx(k.hidden && "opacity-40")}>{k.emoji}</span>
            </button>
            <input
              value={k.label}
              ref={nameBox}
              maxLength={WISH_LABEL_MAX}
              onChange={(e) => onPatch({ label: e.target.value })}
              // 이름 칸을 꾹 누르면 휴대폰의 붙여넣기 메뉴가 나와야 해요
              onTouchStart={(e) => e.stopPropagation()}
              aria-label={`${name} 이름`}
              placeholder="예: 보고 싶은 영화"
              className={cx(inputClass, "flex-1 !py-2.5", k.hidden && "opacity-40")}
            />
            <button type="button" aria-label={`${name} 삭제`} onClick={onRemove} className="flex h-11 w-9 shrink-0 items-center justify-center text-stone-400">
              <Trash2 className="size-4" />
            </button>
          </>
        ) : (
          <p className={cx("flex h-11 min-w-0 flex-1 items-center text-[15px] font-semibold text-stone-700", k.hidden && "opacity-40")}>
            <span className="w-11 shrink-0 text-center text-lg">{k.emoji}</span>
            <span className="truncate pl-1">{k.label}</span>
          </p>
        )}
        <button
          type="button"
          aria-label={`${name} 숨기기`}
          aria-pressed={k.hidden}
          onClick={() => onPatch({ hidden: !k.hidden })}
          className={cx("-mr-1 flex h-11 w-9 shrink-0 items-center justify-center", k.hidden ? "text-stone-300" : "text-brand-500")}
        >
          {k.hidden ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      {custom && (
        <button
          type="button"
          aria-label={`${name} 형식 바꾸기, 지금은 ${WISH_FORMS[form].label}`}
          aria-expanded={picking === "form"}
          onClick={() => onPick("form")}
          className={cx("ml-[4.75rem] flex h-9 items-center gap-1 whitespace-nowrap px-1 text-xs font-semibold", picking === "form" ? "text-brand-600" : "text-stone-500", k.hidden && "opacity-40")}
        >
          형식: {WISH_FORMS[form].label}
          <ChevronDown className={cx("size-3.5 transition-transform", picking === "form" && "rotate-180")} />
        </button>
      )}
      {picking === "form" && (
        <div ref={panel} role="group" aria-label={`${name} 형식`} className="flex scroll-mb-20 flex-col gap-1.5 pb-3">
          {WISH_FORM_KEYS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={form === f}
              onClick={() => {
                onPatch({ form: f });
                onPick("form");
                // 새 분류는 형식을 고르면 바로 이름을 적게 해요
                if (!k.label) nameBox.current?.focus({ preventScroll: true });
              }}
              className={cx("flex items-center gap-3 rounded-2xl p-2.5 text-left", form === f ? "bg-brand-50 ring-2 ring-brand-300" : "ring-1 ring-brand-100")}
            >
              <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-xl ring-1 ring-brand-100">
                {WISH_FORMS[f].emoji}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-stone-800">{WISH_FORMS[f].label}</span>
                <span className="block break-keep text-xs leading-5 text-stone-500">{WISH_FORMS[f].desc}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {picking === "emoji" && (
        <div ref={panel} className="grid scroll-mb-20 grid-cols-8 gap-1 py-2">
          {WISH_EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              aria-label={`${e} 고르기`}
              aria-pressed={k.emoji === e}
              onClick={() => {
                onPatch({ emoji: e });
                onPick("emoji");
              }}
              className={cx("flex h-10 items-center justify-center rounded-xl text-lg", k.emoji === e && "bg-brand-100")}
            >
              {e}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}
