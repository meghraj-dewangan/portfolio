import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '../../lib/utils.js';

export function useSortSensors() {
  return useSensors(
    // a small movement threshold keeps plain clicks working
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
}

function Row({ item, disabled, children }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id, disabled });

  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      disabled={disabled}
      aria-label="Drag to reorder"
      className="shrink-0 cursor-grab touch-none rounded p-1 text-muted hover:text-ink active:cursor-grabbing disabled:cursor-default disabled:opacity-30"
      {...attributes}
      {...listeners}
    >
      <GripVertical className="size-4" />
    </button>
  );

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('card transition-colors hover:border-line-strong', isDragging && 'relative z-10 shadow-float')}
    >
      {children(item, handle)}
    </li>
  );
}

export function SortableList({ items, onReorder, disabled = false, children, className = 'space-y-2' }) {
  const sensors = useSortSensors();

  function onDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;
    const from = items.findIndex((item) => item.id === active.id);
    const to = items.findIndex((item) => item.id === over.id);
    onReorder(arrayMove(items, from, to));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
        <ul className={className}>
          {items.map((item) => (
            <Row key={item.id} item={item} disabled={disabled}>
              {children}
            </Row>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
