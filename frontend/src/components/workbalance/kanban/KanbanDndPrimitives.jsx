import { useDraggable, useDroppable } from '@dnd-kit/core';
import { cn } from '@/lib/utils';
import { COLUMN_DOT_CLASSES } from './kanbanConstants';
import { KanbanIssueCard } from './KanbanIssueCard';

export function DraggableKanbanCard({
  item,
  itemId,
  column,
  columns,
  canDrag,
  isMoving,
  onCardClick,
  onMoveStatus,
  getCardProps,
  renderCard,
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `card:${itemId}`,
    data: {
      item,
      itemId,
      columnId: column.id,
    },
    disabled: !canDrag || isMoving,
  });

  if (typeof renderCard === 'function') {
    return renderCard(item, {
      column,
      isMoving,
      itemCanMove: canDrag,
      isDraggable: canDrag,
      isDragging,
      dragRef: setNodeRef,
      dragAttributes: attributes,
      dragListeners: listeners,
      onMoveStatus,
    });
  }

  const cardProps =
    typeof getCardProps === 'function'
      ? getCardProps(item, { column, isMoving })
      : {};

  return (
    <KanbanIssueCard
      currentColumnId={column.id}
      columns={columns}
      canMove={canDrag}
      isMoving={isMoving}
      isDraggable={canDrag}
      isDragging={isDragging}
      dragRef={setNodeRef}
      dragAttributes={attributes}
      dragListeners={listeners}
      onClick={onCardClick ? () => onCardClick(item) : undefined}
      onMoveStatus={onMoveStatus}
      {...cardProps}
    />
  );
}

export function DroppableKanbanColumn({
  column,
  columnItems,
  activeDrag,
  canMove,
  children,
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: `col:${column.id}`,
    data: {
      columnId: column.id,
    },
    disabled: !canMove,
  });

  const isDropTarget =
    isOver &&
    Boolean(activeDrag) &&
    activeDrag.columnId !== column.id;
  const dotClass =
    COLUMN_DOT_CLASSES[column.tone] || COLUMN_DOT_CLASSES.neutral;

  return (
    <section
      ref={setNodeRef}
      aria-label={column.label}
      data-column-id={column.id}
      data-drop-target={isDropTarget ? 'true' : undefined}
      className={cn(
        'flex min-h-[260px] flex-col gap-2.5 rounded-[8px] border p-2.5 transition-colors duration-150',
        isDropTarget
          ? 'border-dashed border-[var(--ds-border-selected)] bg-[var(--ds-background-selected)]/45 ring-1 ring-[var(--ds-border-selected)]/30'
          : 'border-border bg-[var(--ds-surface-sunken)]'
      )}
    >
      <header className="flex items-center justify-between gap-2 px-1 py-1">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={cn('size-2 shrink-0 rounded-full', dotClass)}
          />
          <h3 className="truncate text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--ds-text-subtle)]">
            {column.label}
          </h3>
        </div>
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-[4px] bg-secondary px-1.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
          {columnItems.length}
        </span>
      </header>

      <div className="flex flex-1 flex-col gap-2">
        {children}

        {isDropTarget && (
          <div className="rounded-[6px] border border-dashed border-[var(--ds-border-selected)] bg-[var(--ds-background-selected)]/60 px-2.5 py-2 text-center text-[11px] font-medium text-[var(--ds-text-selected)]">
            Lepaskan untuk pindah ke {column.label}
          </div>
        )}
      </div>
    </section>
  );
}
