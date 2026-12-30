"use client";

import type { ReactNode } from "react";
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type Modifier } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { swallowClick } from "@/lib/use-long-press";

/** 세로 목록에서는 위아래로만 움직여요 */
const onlyVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

type Props = {
  id: string;
  ids: string[];
  /** 스크린 리더에 읽어 줄 이름 ("노트를", "위시를") */
  what: string;
  /** 같은 값끼리만 자리를 바꿔요. 없으면 어디로든 옮겨요 */
  groupOf?: (id: string) => string;
  /** 옆으로도 이어지는 줄인지 */
  wrap?: boolean;
  onPick?: (id: string) => void;
  onMove: (ids: string[]) => void;
  children: ReactNode;
};

/** 꾹 눌러 끌면(PC는 바로 끌면) 자리를 옮기고, 끌지 않고 손을 떼면 여러 개 고르기가 켜져요. 노트와 위시가 같이 써요. */
export function HoldSort({ id, ids, what, groupOf = () => "", wrap, onPick, onMove, children }: Props) {
  const sensors = useSensors(
    // 꾹 눌러야 집혀요. 그 전에 손가락이 움직이면 평소처럼 화면이 내려가요.
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // 엔터는 열기라서, 키보드로 집을 때는 스페이스만 써요
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );
  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={wrap ? undefined : [onlyVertical]}
      accessibility={{ screenReaderInstructions: { draggable: `스페이스를 누르면 ${what} 집고, 방향키로 옮긴 뒤 스페이스로 내려놓아요.` } }}
      onDragStart={() => void navigator.vibrate?.(15)}
      onDragEnd={({ active, over, delta, activatorEvent }) => {
        const from = ids.indexOf(String(active.id));
        if (from < 0) return;
        // 손가락으로 꾹 눌렀다가 끌지 않고 뗐으면 옮기려던 게 아니에요
        if (onPick && "touches" in activatorEvent && Math.hypot(delta.x, delta.y) < 8) {
          swallowClick();
          setTimeout(() => window.dispatchEvent(new PointerEvent("pointerup")));
          return onPick(ids[from]);
        }
        const to = ids.indexOf(String(over?.id));
        if (to < 0) return;
        // 다른 묶음 위에 놓으면 내 묶음의 가장 가까운 자리로
        const group = groupOf(ids[from]);
        const first = ids.findIndex((x) => groupOf(x) === group);
        const last = ids.findLastIndex((x) => groupOf(x) === group);
        const target = Math.min(Math.max(to, first), last);
        if (target !== from) onMove(arrayMove(ids, from, target));
      }}
    >
      <SortableContext items={ids} strategy={wrap ? rectSortingStrategy : verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}
