import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { cn } from '@/lib/utils';
import { OVERLAY_DROP_ANIMATION } from './kanban/kanbanConstants';
import {
  DraggableKanbanCard,
  DroppableKanbanColumn,
} from './kanban/KanbanDndPrimitives';
import { KanbanIssueCard } from './kanban/KanbanIssueCard';
import {
  KanbanEmptyState,
  KanbanErrorState,
  KanbanLoadingSkeleton,
} from './kanban/KanbanStates';

export { KanbanIssueCard };

export function KanbanBoard({
  columns = [],
  items = [],
  getItemId = (item) => item?.id,
  getColumnId = (item) => item?.status,
  renderCard,
  getCardProps,
  onCardClick,
  onMoveStatus,
  movingItemId = null,
  canMove = true,
  loading = false,
  error = '',
  onRetry,
  emptyTitle = 'Belum ada item pada papan',
  emptyDescription = 'Data akan tampil sebagai kartu isu sesuai kolom statusnya.',
  emptyAction,
  className,
}) {
  const [activeDrag, setActiveDrag] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const safeItems = Array.isArray(items) ? items : [];
  const isInitialLoading = loading && safeItems.length === 0;
  const isRefetching = loading && safeItems.length > 0;
  const gridColsClass =
    columns.length <= 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-4';
  const dragEnabled = Boolean(canMove && typeof onMoveStatus === 'function');

  const handleDragStart = (event) => {
    const data = event.active?.data?.current;
    if (!data?.item) return;
    setActiveDrag({
      item: data.item,
      itemId: data.itemId,
      columnId: data.columnId,
    });
  };

  const handleDragEnd = (event) => {
    const data = event.active?.data?.current;
    const targetColumnId = event.over?.data?.current?.columnId;
    setActiveDrag(null);

    if (
      !dragEnabled ||
      !data?.item ||
      !targetColumnId ||
      targetColumnId === data.columnId
    ) {
      return;
    }

    onMoveStatus(data.item, targetColumnId);
  };

  const handleDragCancel = () => {
    setActiveDrag(null);
  };

  if (error) {
    return (
      <KanbanErrorState error={error} onRetry={onRetry} className={className} />
    );
  }

  if (isInitialLoading) {
    return (
      <KanbanLoadingSkeleton
        columns={columns}
        gridColsClass={gridColsClass}
        className={className}
      />
    );
  }

  if (safeItems.length === 0) {
    return (
      <KanbanEmptyState
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        emptyAction={emptyAction}
        className={className}
      />
    );
  }

  const overlayColumn = activeDrag
    ? columns.find((col) => col.id === activeDrag.columnId) || null
    : null;
  const overlayCardProps =
    activeDrag && typeof getCardProps === 'function'
      ? getCardProps(activeDrag.item, { column: overlayColumn, isMoving: false })
      : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div
        data-slot="kanban-board"
        className={cn(
          'grid grid-cols-1 gap-3 transition-opacity duration-150 md:grid-cols-2',
          gridColsClass,
          isRefetching && 'pointer-events-none opacity-65',
          className
        )}
      >
        {columns.map((column) => {
          const columnItems = safeItems.filter(
            (item) => getColumnId(item) === column.id
          );

          return (
            <DroppableKanbanColumn
              key={column.id}
              column={column}
              columnItems={columnItems}
              activeDrag={activeDrag}
              canMove={dragEnabled}
            >
              {columnItems.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-[6px] border border-dashed border-border px-3 py-8 text-center text-xs text-muted-foreground">
                  {column.emptyLabel || 'Tidak ada item'}
                </div>
              ) : (
                columnItems.map((item) => {
                  const itemId = getItemId(item);
                  const isMoving =
                    movingItemId !== null && movingItemId === itemId;
                  const handleMove = onMoveStatus
                    ? (nextStatus) => onMoveStatus(item, nextStatus)
                    : undefined;

                  return (
                    <DraggableKanbanCard
                      key={itemId}
                      item={item}
                      itemId={itemId}
                      column={column}
                      columns={columns}
                      canDrag={dragEnabled}
                      isMoving={isMoving}
                      onCardClick={onCardClick}
                      onMoveStatus={handleMove}
                      getCardProps={getCardProps}
                      renderCard={renderCard}
                    />
                  );
                })
              )}
            </DroppableKanbanColumn>
          );
        })}
      </div>

      <DragOverlay dropAnimation={OVERLAY_DROP_ANIMATION}>
        {activeDrag ? (
          typeof renderCard === 'function' ? (
            renderCard(activeDrag.item, {
              column: overlayColumn,
              isMoving: false,
              itemCanMove: dragEnabled,
              isDragOverlay: true,
            })
          ) : (
            <KanbanIssueCard
              isDragOverlay
              currentColumnId={activeDrag.columnId}
              columns={columns}
              canMove={false}
              {...(overlayCardProps || {})}
            />
          )
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
