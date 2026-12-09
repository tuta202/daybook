"use client";

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent, type Modifier } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useId, useOptimistic, useTransition, type ReactNode } from "react";
import { reorderTasks } from "@/app/actions";
import { TaskRow, type RowDrag } from "@/components/task-row";
import { showToast } from "@/components/toaster";
import type { Horizon, Task } from "@/lib/types";

export type SortableItem = { task: Task; goal?: { title: string; horizon: Horizon }; canPin: boolean };

/** A list only moves up and down. */
const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

function SortableRow({ item, today, handle }: { item: SortableItem; today: string; handle: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.task.id, disabled: !handle });
  return (
    <TaskRow
      task={item.task}
      goal={item.goal}
      canPin={item.canPin}
      today={today}
      drag={handle ? { setNodeRef, style: { transform: CSS.Translate.toString(transform), transition }, dragging: isDragging, handle: { ...attributes, ...listeners } as RowDrag["handle"] } : undefined}
    />
  );
}

/**
 * The tasks of one list (the pinned ones, the rest of today, or one planned day) that can be dragged into order: by the grip on the
 * left with a mouse, finger or pen, or with the keyboard (Space to pick up, arrows to move, Space to drop, Esc to cancel).
 * The new order shows at once and is saved in the background; `children` (the empty slots) stay below the tasks.
 */
export function SortableTasks({ day, today, items, children }: { day: string; today: string; items: SortableItem[]; children?: ReactNode }) {
  const [ids, setIds] = useOptimistic(items.map((i) => i.task.id));
  const [, start] = useTransition();
  const contextId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const byId = new Map(items.map((i) => [i.task.id, i]));
  const ordered = ids.map((id) => byId.get(id)).filter((i): i is SortableItem => Boolean(i));
  const title = (id: unknown) => byId.get(String(id))?.task.title ?? "task";
  const place = (id: unknown) => `position ${ids.indexOf(String(id)) + 1} of ${ids.length}`;

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    const next = arrayMove(ids, from, to);
    start(async () => {
      setIds(next);
      const r = await reorderTasks(day, next);
      if (!r.ok) showToast(r.message, "error");
    });
  };

  return (
    <DndContext
      id={contextId}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[verticalOnly]}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${title(active.id)}. It is at ${place(active.id)}. Use the arrow keys to move it.`,
          onDragOver: ({ active, over }) => (over ? `${title(active.id)} is now over ${place(over.id)}.` : undefined),
          onDragEnd: ({ active, over }) => (over ? `Dropped ${title(active.id)} at ${place(over.id)}.` : `Dropped ${title(active.id)}.`),
          onDragCancel: ({ active }) => `Cancelled. ${title(active.id)} is back where it was.`,
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="-mx-1 sm:-mx-2">
          {ordered.map((item) => (
            <SortableRow key={item.task.id} item={item} today={today} handle={ordered.length > 1} />
          ))}
          {children}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
