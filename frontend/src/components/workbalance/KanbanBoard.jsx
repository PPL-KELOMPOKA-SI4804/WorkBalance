import { isValidElement } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  CalendarClock,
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
  onClick,
  onMoveStatus,
  className,
}) {
  const targetColumns = columns.filter((col) => col.id !== currentColumnId);
  const showMoveMenu = canMove && typeof onMoveStatus === 'function' && targetColumns.length > 0;
  const isInteractive = typeof onClick === 'function';

  return (
    <div
      data-slot="kanban-issue-card"
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onClick={isInteractive ? onClick : undefined}
      onKeyDown={
        isInteractive
          ? (event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onClick(event);
              }
            }
          : undefined
      }
      className={cn(
        'group relative flex flex-col gap-2.5 rounded-[6px] border border-border bg-[var(--ds-surface-raised)] p-3 text-left shadow-[var(--ds-shadow-raised)] transition-colors duration-150 hover:bg-[var(--ds-surface-raised-hovered)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]',
        isInteractive && 'cursor-pointer',
        isMoving && 'opacity-70',
        className
      )}
    >
      <div className="flex flex-col gap-1">
        <p className="line-clamp-2 text-[13.5px] leading-snug font-medium text-foreground">
          {title}
        </p>
        {subtitle && (
          <p className="line-clamp-1 text-xs text-muted-foreground">
            {subtitle}
          </p>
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
          {assigneeName && (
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
          )}

          {showMoveMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={isMoving}
                  aria-label="Ubah status"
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
  const safeItems = Array.isArray(items) ? items : [];
  const isInitialLoading = loading && safeItems.length === 0;
  const isRefetching = loading && safeItems.length > 0;
  const gridColsClass =
    columns.length <= 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-4';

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

  return (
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
        const dotClass =
          COLUMN_DOT_CLASSES[column.tone] || COLUMN_DOT_CLASSES.neutral;

        return (
          <section
            key={column.id}
            aria-label={column.label}
            className="flex min-h-[260px] flex-col gap-2.5 rounded-[8px] border border-border bg-[var(--ds-surface-sunken)] p-2.5"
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
              {columnItems.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-[6px] border border-dashed border-border px-3 py-8 text-center text-xs text-muted-foreground">
                  {column.emptyLabel || 'Tidak ada item'}
                </div>
              ) : (
                columnItems.map((item) => {
                  const itemId = getItemId(item);
                  const isMoving = movingItemId !== null && movingItemId === itemId;
                  const handleMove = onMoveStatus
                    ? (nextStatus) => onMoveStatus(item, nextStatus)
                    : undefined;

                  if (typeof renderCard === 'function') {
                    return renderCard(item, {
                      column,
                      isMoving,
                      itemCanMove: canMove,
                      onMoveStatus: handleMove,
                    });
                  }

                  const cardProps =
                    typeof getCardProps === 'function'
                      ? getCardProps(item, { column, isMoving })
                      : {};

                  return (
                    <KanbanIssueCard
                      key={itemId}
                      currentColumnId={column.id}
                      columns={columns}
                      canMove={canMove}
                      isMoving={isMoving}
                      onClick={onCardClick ? () => onCardClick(item) : undefined}
                      onMoveStatus={handleMove}
                      {...cardProps}
                    />
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
