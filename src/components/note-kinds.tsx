"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEventHandler, type PointerEventHandler, type TouchEventHandler } from "react";
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, Eye, EyeOff, GripVertical, Plus, Trash2 } from "lucide-react";
import { saveNoteKinds } from "@/app/actions";
import { NoteSheet } from "@/components/note-sheet";
import { holdClass } from "@/lib/use-long-press";
import { Button, cx, inputClass } from "@/components/ui";
import { KINDS_MAX, KIND_EMOJIS, KIND_LABEL_MAX, NOTE_FORMS, NOTE_FORM_KEYS, NOTE_KINDS, isBuiltinKind, type KindItem, type NoteForm, type NoteKind } from "@/lib/notes";

const newKey = () => `c_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;

type Picking = "emoji" | "form";

type Props = {
  kinds: KindItem[];
  base: string | null;
  /** 분류마다 담긴 노트 수 */
  counts: Map<NoteKind, number>;
  /** 우리 캐릭터가 있어서 유행어를 보낼 수 있는지 */
  canSay: boolean;
  onClose: () => void;
};

/** 분류의 이름·그림·형식·순서를 바꾸고, 숨기고, 새로 만드는 창 */
export function NoteKinds({ kinds, base, counts, canSay, onClose }: Props) {
  // 연 뒤에 화면이 새로 그려져도, 열 때 본 목록을 기준으로 저장해요
  const [opened] = useState({ kinds, base });
  const [items, setItems] = useState(kinds);
  // 펼쳐 둔 고르기 칸 (한 번에 하나)
  const [picking, setPicking] = useState<{ key: NoteKind; what: Picking } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();
  const sensors = useSensors(
    // 손잡이는 바로 끌리고(PointerSensor), 나머지 자리는 꾹 눌러야 끌려요(TouchSensor). 아래 Row에서 나눠 달아요.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const changed = JSON.stringify(items) !== JSON.stringify(opened.kinds);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  const patch = (key: NoteKind, p: Partial<KindItem>) => {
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
    setItems((list) => [...list, { key, label: "", emoji: "⭐", hidden: false, form: "text", say: false }]);
  };
  const remove = (k: KindItem) => {
    const n = counts.get(k.key) ?? 0;
    if (n > 0) setError(`"${k.label}"에 노트가 ${n}개 있어요. 노트를 다른 분류로 옮기거나, 지우는 대신 숨겨 주세요.`);
    else setItems((list) => list.filter((x) => x.key !== k.key));
  };
  const save = () => {
    // 기본 분류는 이름을 비우면 원래 이름으로 돌아가요
    const next = items.map((k) => ({ ...k, label: k.label.trim() || (isBuiltinKind(k.key) ? NOTE_KINDS[k.key].label : "") }));
    if (next.some((k) => !k.label)) return setError("새 분류의 이름을 적어 주세요.");
    if (new Set(next.map((k) => k.label)).size < next.length) return setError("이름이 같은 분류가 있어요. 하나를 다르게 적어 주세요.");
    if (next.every((k) => k.hidden)) return setError("분류를 하나는 보이게 해 주세요.");
    setError(null);
    start(async () => {
      const res = await saveNoteKinds(opened.base, next).catch(() => ({ ok: false, reason: "failed" }));
      if (res.ok) onClose();
      else setError(res.reason === "stale" ? "다른 기기에서 먼저 바꿨어요. 창을 닫았다 다시 열어 주세요." : "저장하지 못했어요. 바꾼 건 그대로 있으니 다시 눌러 주세요.");
    });
  };

  return (
    <NoteSheet title="분류 바꾸기" onClose={close} closeOnBackdrop={!changed}>
      <p className="text-xs leading-5 text-stone-400">
        이름 아래의 형식을 누르면 노트가 보이는 모양을 바꿀 수 있어요. 나에게만 적용되고, 숨기거나 형식을 바꿔도 적어 둔 노트는 그대로예요.
      </p>
      <DndContext
        id="note-kinds"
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
          <ul className="flex flex-col gap-1.5">
            {items.map((k) => (
              <KindRow
                key={k.key}
                item={k}
                canSay={canSay}
                picking={picking?.key === k.key ? picking.what : null}
                onPick={(what) => setPicking((p) => (p?.key === k.key && p.what === what ? null : { key: k.key, what }))}
                onPatch={(p) => patch(k.key, p)}
                onRemove={() => remove(k)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {items.length < KINDS_MAX && (
        <Button variant="soft" size="sm" onClick={create} className="self-start">
          <Plus className="size-4" /> 새 분류
        </Button>
      )}
      <div className="sticky -bottom-5 -mx-5 -mb-5 flex items-center justify-between gap-3 bg-white px-5 pb-5 pt-2">
        <p role="alert" className="min-w-0 text-xs font-semibold leading-5 text-danger-600">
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
  item: KindItem;
  canSay: boolean;
  picking: Picking | null;
  onPick: (what: Picking) => void;
  onPatch: (p: Partial<KindItem>) => void;
  onRemove: () => void;
};

function KindRow({ item: k, canSay, picking, onPick, onPatch, onRemove }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: k.key });
  const custom = !isBuiltinKind(k.key);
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
          maxLength={KIND_LABEL_MAX}
          onChange={(e) => onPatch({ label: e.target.value })}
          // 이름 칸을 꾹 누르면 휴대폰의 붙여넣기 메뉴가 나와야 해요
          onTouchStart={(e) => e.stopPropagation()}
          aria-label={`${name} 이름`}
          placeholder={isBuiltinKind(k.key) ? NOTE_KINDS[k.key].label : "예: 여행"}
          className={cx(inputClass, "flex-1 !py-2.5", k.hidden && "opacity-40")}
        />
        {custom && (
          <button type="button" aria-label={`${name} 지우기`} onClick={onRemove} className="flex h-11 w-9 shrink-0 items-center justify-center text-stone-400">
            <Trash2 className="size-4" />
          </button>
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
      <div className="ml-[4.75rem] flex flex-wrap items-center gap-x-3 whitespace-nowrap">
        <button
          type="button"
          aria-label={`${name} 형식 바꾸기, 지금은 ${NOTE_FORMS[k.form].label}`}
          aria-expanded={picking === "form"}
          onClick={() => onPick("form")}
          className={cx("flex h-9 items-center gap-1 px-1 text-xs font-semibold", picking === "form" ? "text-brand-600" : "text-stone-500", k.hidden && "opacity-40")}
        >
          형식: {NOTE_FORMS[k.form].label}
          <ChevronDown className={cx("size-3.5 transition-transform", picking === "form" && "rotate-180")} />
        </button>
        {canSay && k.form === "pill" && (
          <button
            type="button"
            role="switch"
            aria-checked={k.say}
            aria-label={`${name} 캐릭터 유행어로 보내기`}
            onClick={() => onPatch({ say: !k.say })}
            className={cx("flex h-9 items-center gap-1.5 px-1 text-xs font-semibold", k.say ? "text-brand-600" : "text-stone-500", k.hidden && "opacity-40")}
          >
            💬 캐릭터 유행어
            <span aria-hidden className={cx("flex h-4 w-7 items-center rounded-full p-0.5 transition", k.say ? "bg-brand-500" : "bg-stone-200")}>
              <span className={cx("size-3 rounded-full bg-[#fff] shadow transition", k.say && "translate-x-3")} />
            </span>
          </button>
        )}
      </div>
      {picking === "form" && (
        <div ref={panel} role="group" aria-label={`${name} 형식`} className="flex scroll-mb-20 flex-col gap-1.5 pb-3">
          {NOTE_FORM_KEYS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={k.form === f}
              onClick={() => {
                onPatch({ form: f });
                onPick("form");
                // 새 분류는 형식을 고르면 바로 이름을 적게 해요
                if (!k.label) nameBox.current?.focus({ preventScroll: true });
              }}
              className={cx("flex items-center gap-3 rounded-2xl p-2.5 text-left", k.form === f ? "bg-brand-50 ring-2 ring-brand-300" : "ring-1 ring-brand-100")}
            >
              <FormPreview form={f} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-stone-800">{NOTE_FORMS[f].label}</span>
                <span className="block text-xs leading-5 text-stone-500">{NOTE_FORMS[f].desc}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {picking === "emoji" && (
        <div ref={panel} className="grid scroll-mb-20 grid-cols-8 gap-1 py-2">
          {KIND_EMOJIS.map((e) => (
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

/** 형식마다 노트가 어떻게 보이는지 작게 그린 그림 */
function FormPreview({ form }: { form: NoteForm }) {
  const line = (width: string) => <span className={cx("h-1.5 rounded-full bg-stone-300", width)} />;
  return (
    <span aria-hidden className="flex h-12 w-16 shrink-0 flex-col justify-center gap-1.5 rounded-xl bg-white px-2 ring-1 ring-brand-100">
      {form === "text" && (
        <>
          {line("w-full")}
          {line("w-full")}
          {line("w-2/3")}
        </>
      )}
      {form === "pill" && (
        <>
          <span className="flex gap-1">
            <span className="h-3 w-5 rounded-full bg-brand-200" />
            <span className="h-3 w-6 rounded-full bg-brand-200" />
          </span>
          <span className="h-3 w-8 rounded-full bg-brand-200" />
        </>
      )}
      {form === "check" &&
        [true, false].map((on) => (
          <span key={String(on)} className="flex items-center gap-1.5">
            <span className={cx("size-3 shrink-0 rounded-full ring-1 ring-brand-400", on && "bg-brand-400")} />
            {line("flex-1")}
          </span>
        ))}
      {form === "label" && (
        <>
          <span className="h-1.5 w-1/2 rounded-full bg-brand-400" />
          {line("w-full")}
          {line("w-2/3")}
        </>
      )}
      {form === "date" && (
        <>
          {line("w-full")}
          {line("w-2/3")}
          <span className="text-[9px] font-semibold leading-none text-stone-400">12월 24일</span>
        </>
      )}
    </span>
  );
}
