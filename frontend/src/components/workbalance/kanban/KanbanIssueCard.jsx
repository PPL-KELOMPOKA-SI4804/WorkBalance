import { isValidElement } from 'react';
import {
  ArrowRightLeft,
  CalendarClock,
  GripVertical,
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
import { Spinner } from '@/components/ui/spinner';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { IssueKeyChip } from '../IssueKeyChip';
import { StatusBadge } from '../StatusBadge';
import { COLUMN_DOT_CLASSES } from './kanbanConstants';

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
