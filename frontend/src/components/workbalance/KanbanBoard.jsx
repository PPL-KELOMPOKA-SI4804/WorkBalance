import { isValidElement, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  AlertCircle,
  ArrowRightLeft,
  CalendarClock,
  GripVertical,
  Inbox,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { getInitials } from '@/lib/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { IssueKeyChip } from './IssueKeyChip';
import { StatusBadge } from './StatusBadge';

const COLUMN_DOT_CLASSES = {
  info: 'bg-[var(--ds-icon-information)]',
  warning: 'bg-[var(--ds-icon-warning)]',
  success: 'bg-[var(--ds-icon-success)]',
  danger: 'bg-[var(--ds-icon-danger)]',
  discovery: 'bg-[var(--ds-icon-discovery)]',
  neutral: 'bg-[var(--ds-icon-subtlest)]',
};

const OVERLAY_DROP_ANIMATION = {
  duration: 160,
  easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)',
};

export function KanbanIssueCard({
  issueKey,
  keyPrefix,
  keyId,
  keyIcon,
  keyTone = 'neutral',
  title,
  subtitle,
  badges = [],
  meta,
  assigneeName,
  assigneeCode,
  dueLabel,
  isOverdue = false,
  currentColumnId,
  columns = [],
  canMove = false,
  isMoving = false,
  isDraggable = false,
  isDragging = false,
  isDragOverlay = false,
  dragRef,
  dragAttributes,
  dragListeners,
  onClick,
  onMoveStatus,
  className,
}) {
  const targetColumns = columns.filter((col) => col.id !== currentColumnId);
  const showMoveMenu =
    !isDragOverlay &&
    canMove &&
    typeof onMoveStatus === 'function' &&
    targetColumns.length > 0;
  const isInteractive = typeof onClick === 'function';

  const handleKeyDown = (event) => {
    if (isDraggable && dragListeners?.onKeyDown) {
      dragListeners.onKeyDown(event);
    }
    if (event.defaultPrevented || !isInteractive) return;
    if (event.target !== event.currentTarget) return;

    const openWithKey = isDraggable
      ? event.key === 'Enter'
      : event.key === 'Enter' || event.key === ' ';
    if (openWithKey) {
      event.preventDefault();
      onClick(event);
    }
  };

  return (
    <div
      ref={dragRef}
      data-slot="kanban-issue-card"
      data-dragging={isDragging ? 'true' : undefined}
      role={isInteractive && !isDraggable ? 'button' : undefined}
      tabIndex={isInteractive && !isDraggable ? 0 : undefined}
      {...(isDraggable ? dragAttributes : {})}
      {...(isDraggable ? dragListeners : {})}
      onClick={
        isInteractive && !isDragging && !isDragOverlay
          ? onClick
          : undefined
      }
      onKeyDown={
        isInteractive || isDraggable ? handleKeyDown : undefined
      }
      className={cn(
        'group relative flex flex-col gap-2.5 rounded-[6px] border border-border bg-[var(--ds-surface-raised)] p-3 text-left shadow-[var(--ds-shadow-raised)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]',
        !isDragging && !isDragOverlay && 'hover:bg-[var(--ds-surface-raised-hovered)]',
        isDraggable && !isDragOverlay && 'cursor-grab touch-none active:cursor-grabbing',
        !isDraggable && isInteractive && !isDragOverlay && 'cursor-pointer',
        isDragging && 'border-dashed border-[var(--ds-border-selected)] opacity-35',
        isDragOverlay &&
          'pointer-events-none rotate-[1.25deg] cursor-grabbing shadow-[var(--ds-shadow-overlay)] ring-2 ring-[var(--ds-border-selected)]',
        isMoving && !isDragging && 'opacity-70',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="line-clamp-2 text-[13.5px] leading-snug font-medium text-foreground">
            {title}
          </p>
          {subtitle && (
            <p className="line-clamp-1 text-xs text-muted-foreground">
              {subtitle}
            </p>
          )}
        </div>

        {(isDraggable || isDragOverlay) && (
          <GripVertical
            aria-hidden="true"
            className={cn(
              'mt-0.5 size-3.5 shrink-0 text-[var(--ds-icon-subtlest)] transition-opacity',
              isDragOverlay
                ? 'opacity-100 text-[var(--ds-icon-selected)]'
                : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
            )}
          />
        )}
      </div>

      {badges.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {badges.map((badge, index) => {
            if (isValidElement(badge)) {
              return badge;
            }
            if (!badge || typeof badge !== 'object') return null;
            return (
              <StatusBadge
                key={badge.key || badge.status || badge.label || index}
                status={badge.status}
                tone={badge.tone}
                label={badge.label}
                appearance={badge.appearance}
                showDot={badge.showDot ?? false}
              />
            );
          })}
        </div>
      )}

      {meta && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {meta}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 pt-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <IssueKeyChip
            size="sm"
            code={issueKey}
            prefix={keyPrefix}
            id={keyId}
            icon={keyIcon}
            tone={keyTone}
          />
          {dueLabel && (
            <span
              className={cn(
                'inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium tabular-nums',
                isOverdue ? 'text-danger' : 'text-muted-foreground'
              )}
            >
              <CalendarClock className="size-3 shrink-0" aria-hidden="true" />
              <span>{dueLabel}</span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {assigneeName &&
            (isDragOverlay ? (
              <Avatar className="size-6 border border-border">
                <AvatarFallback className="bg-[var(--ds-background-selected)] text-[10px] font-semibold text-[var(--ds-text-selected)]">
                  {getInitials(assigneeName)}
                </AvatarFallback>
              </Avatar>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <Avatar className="size-6 border border-border">
                      <AvatarFallback className="bg-[var(--ds-background-selected)] text-[10px] font-semibold text-[var(--ds-text-selected)]">
                        {getInitials(assigneeName)}
                      </AvatarFallback>
                    </Avatar>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={4}>
                  <span>
                    {assigneeName}
                    {assigneeCode ? ` (${assigneeCode})` : ''}
                  </span>
                </TooltipContent>
              </Tooltip>
            ))}

          {showMoveMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={isMoving}
                  aria-label="Ubah status"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {isMoving ? (
                    <Spinner className="size-3" />
                  ) : (
                    <ArrowRightLeft className="size-3" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-48"
                onClick={(event) => event.stopPropagation()}
              >
                <DropdownMenuLabel className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                  Pindahkan Status
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {targetColumns.map((col) => {
                  const dotClass =
                    COLUMN_DOT_CLASSES[col.tone] || COLUMN_DOT_CLASSES.neutral;
                  return (
                    <DropdownMenuItem
                      key={col.id}
                      onSelect={(event) => {
                        event.stopPropagation();
                        onMoveStatus(col.id);
                      }}
                      className="gap-2"
                    >
                      <span
                        aria-hidden="true"
                        className={cn('size-2 shrink-0 rounded-full', dotClass)}
                      />
                      <span className="truncate">{col.label}</span>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </div>
  );
}

function DraggableKanbanCard({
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

function DroppableKanbanColumn({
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
      <div
        data-slot="kanban-board"
        className={cn(
          'flex flex-col items-center justify-center gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] px-6 py-12 text-center shadow-[var(--ds-shadow-raised)]',
          className
        )}
      >
        <div className="flex size-10 items-center justify-center rounded-full bg-danger-subtle text-danger">
          <AlertCircle className="size-5" />
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-foreground">
            Gagal memuat papan
          </p>
          <p className="max-w-md text-xs text-muted-foreground">{error}</p>
        </div>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            Coba Lagi
          </Button>
        )}
      </div>
    );
  }

  if (isInitialLoading) {
    return (
      <div
        data-slot="kanban-board"
        className={cn('grid grid-cols-1 gap-3 md:grid-cols-2', gridColsClass, className)}
      >
        {(columns.length > 0 ? columns : [{ id: '1' }, { id: '2' }, { id: '3' }]).map(
          (col) => (
            <div
              key={col.id}
              className="flex flex-col gap-2.5 rounded-[8px] border border-border bg-[var(--ds-surface-sunken)] p-2.5"
            >
              <Skeleton className="h-6 w-28 rounded-[4px]" />
              <Skeleton className="h-24 w-full rounded-[6px]" />
              <Skeleton className="h-24 w-full rounded-[6px]" />
              <Skeleton className="h-24 w-full rounded-[6px]" />
            </div>
          )
        )}
      </div>
    );
  }

  if (safeItems.length === 0) {
    return (
      <div
        data-slot="kanban-board"
        className={cn(
          'rounded-[8px] border border-border bg-[var(--ds-surface-raised)] shadow-[var(--ds-shadow-raised)]',
          className
        )}
      >
        <Empty className="border-0 py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Inbox className="size-5" />
            </EmptyMedia>
            <EmptyTitle>{emptyTitle}</EmptyTitle>
            <EmptyDescription>{emptyDescription}</EmptyDescription>
          </EmptyHeader>
          {emptyAction && <EmptyContent>{emptyAction}</EmptyContent>}
        </Empty>
      </div>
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
