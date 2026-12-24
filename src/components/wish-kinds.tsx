"use client";

import { useEffect, useState, useTransition } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, GripVertical, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { saveWishTabs } from "@/app/actions";
import { NoteSheet } from "@/components/note-sheet";
import { Button, cx, inputClass } from "@/components/ui";
import { CUSTOM_KINDS_MAX, WISH_EMOJIS, WISH_LABEL_MAX, isCustomWishKind, type WishTab } from "@/lib/wish";

const newKey = () => `c_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;

/** 위시 화면 오른쪽 위의 "분류" 버튼 */
export function WishKindsButton({ tabs }: { tabs: WishTab[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/90 px-4 py-2.5 text-sm font-semibold text-stone-500 ring-1 ring-brand-100 active:scale-[0.97]"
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
  const [picking, setPicking] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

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
    setAdded(key);
    setItems((list) => [...list, { key, label: "", emoji: WISH_EMOJIS[0], hidden: false }]);
  };
  const save = () => {
    const next = items.map((k) => ({ ...k, label: k.label.trim() }));
    if (next.some((k) => !k.label)) return setError("분류의 이름을 적어 주세요.");
    if (new Set(next.map((k) => k.label)).size < next.length) return setError("이름이 같은 분류가 있어요. 하나를 다르게 적어 주세요.");
    if (next.every((k) => k.hidden)) return setError("분류를 하나는 보이게 해 주세요.");
    setError(null);
    const before = new Map(opened.map((k) => [k.key, k]));
    const removed = opened.filter((k) => !next.some((n) => n.key === k.key));
    const row = ({ key, label, emoji }: WishTab) => ({ key, label, emoji });
    start(async () => {
      const res = await saveWishTabs({
        tabs: next.map(({ key, hidden }) => ({ key, hidden })),
        added: next.filter((k) => !before.has(k.key)).map(row),
        changed: next
          .filter((k) => {
            const old = before.get(k.key);
            return old && (old.label !== k.label || old.emoji !== k.emoji);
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
      <p className="break-keep text-xs leading-5 text-stone-500">순서와 숨기기는 내 화면만 바뀌어요. 새로 만든 분류는 두 사람 모두에게 보여요.</p>
      <DndContext
        id="wish-kinds"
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
          <ul className="flex flex-col gap-1">
            {items.map((k) => (
              <Row
                key={k.key}
                item={k}
                focus={k.key === added}
                picking={picking === k.key}
                onPick={() => setPicking((p) => (p === k.key ? null : k.key))}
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
  focus: boolean;
  picking: boolean;
  onPick: () => void;
  onPatch: (p: Partial<WishTab>) => void;
  onRemove: () => void;
};

function Row({ item: k, focus, picking, onPick, onPatch, onRemove }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: k.key });
  const custom = isCustomWishKind(k.key);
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
        {custom ? (
          <>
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
              maxLength={WISH_LABEL_MAX}
              onChange={(e) => onPatch({ label: e.target.value })}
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
      {picking && (
        <div className="grid grid-cols-8 gap-1 py-2">
          {WISH_EMOJIS.map((e) => (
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
