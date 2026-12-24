"use client";

import { useEffect, useState, useTransition } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, GripVertical, Plus, Trash2 } from "lucide-react";
import { saveNoteKinds } from "@/app/actions";
import { NoteSheet } from "@/components/note-sheet";
import { Button, cx, inputClass } from "@/components/ui";
import { KINDS_MAX, KIND_EMOJIS, KIND_LABEL_MAX, NOTE_KINDS, isBuiltinKind, type KindItem, type NoteKind } from "@/lib/notes";

const newKey = () => `c_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;

type Props = {
  kinds: KindItem[];
  base: string | null;
  /** 분류마다 담긴 노트 수 */
  counts: Map<NoteKind, number>;
  onClose: () => void;
};

/** 분류의 이름·그림·순서를 바꾸고, 숨기고, 새로 만드는 창 */
export function NoteKinds({ kinds, base, counts, onClose }: Props) {
  // 연 뒤에 화면이 새로 그려져도, 열 때 본 목록을 기준으로 저장해요
  const [opened] = useState({ kinds, base });
  const [items, setItems] = useState(kinds);
  const [picking, setPicking] = useState<NoteKind | null>(null);
  const [added, setAdded] = useState<NoteKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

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
    setAdded(key);
    setItems((list) => [...list, { key, label: "", emoji: "⭐", hidden: false }]);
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
      <p className="text-xs leading-5 text-stone-400">나에게만 적용돼요. 숨겨도 노트는 지워지지 않아요.</p>
      <DndContext
        id="note-kinds"
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[({ transform }) => ({ ...transform, x: 0 })]}
        accessibility={{ screenReaderInstructions: { draggable: "스페이스를 누르면 분류를 집고, 방향키로 옮긴 뒤 스페이스로 내려놓아요." } }}
        onDragStart={() => setPicking(null)}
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
                focus={k.key === added}
                picking={picking === k.key}
                onPick={() => setPicking((p) => (p === k.key ? null : k.key))}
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
  focus: boolean;
  picking: boolean;
  onPick: () => void;
  onPatch: (p: Partial<KindItem>) => void;
  onRemove: () => void;
};

function KindRow({ item: k, focus, picking, onPick, onPatch, onRemove }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: k.key });
  const custom = !isBuiltinKind(k.key);
  const name = k.label || "새 분류";
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx("rounded-2xl bg-white", isDragging && "relative z-10 shadow-soft ring-2 ring-brand-300")}
    >
      <div className="flex items-center gap-1">
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`${name} 순서 옮기기`}
          className="-ml-2 flex h-11 w-8 shrink-0 touch-none items-center justify-center text-stone-300"
        >
          <GripVertical className="size-5" />
        </button>
        <button
          type="button"
          aria-label={`${name} 그림 바꾸기`}
          aria-expanded={picking}
          onClick={onPick}
          className={cx("flex size-11 shrink-0 items-center justify-center rounded-2xl text-lg", picking ? "bg-brand-100" : "bg-brand-50")}
        >
          <span className={cx(k.hidden && "opacity-40")}>{k.emoji}</span>
        </button>
        <input
          value={k.label}
          autoFocus={focus}
          maxLength={KIND_LABEL_MAX}
          onChange={(e) => onPatch({ label: e.target.value })}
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
      {picking && (
        <div className="grid grid-cols-8 gap-1 py-2">
          {KIND_EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              aria-label={`${e} 고르기`}
              aria-pressed={k.emoji === e}
              onClick={() => {
                onPatch({ emoji: e });
                onPick();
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
