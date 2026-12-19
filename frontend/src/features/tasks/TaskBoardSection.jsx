import { ClipboardList, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { IssueKeyChip, KanbanBoard } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { PRIORITY_META, TASK_KANBAN_COLUMNS, getTaskDeadlineBadge } from './taskMeta';

export default function TaskBoardSection({
  tasks,
  loading,
  errorMsg,
  onRetry,
  readOnly,
  movingTaskId,
  onMoveStatus,
  onCardClick,
  search,
  onSearchChange,
  hasActiveFilters,
  viewSwitcher,
  primaryCreateButton,
  filterControls,
  emptyAction,
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-4 shadow-[var(--ds-shadow-raised)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              {readOnly ? 'Papan Tugas Tim' : 'Papan Kanban Tugas'}
            </h3>
            <span className="inline-flex h-5 items-center rounded-[4px] bg-secondary px-1.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
              {tasks.length} tugas
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewSwitcher}
            {primaryCreateButton}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--ds-icon-subtlest)]"
            />
            <Input
              id="tasks-board-search"
              name="tasks_board_search"
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari judul tugas atau departemen..."
              className="h-8 rounded-[6px] pl-8 pr-7 text-xs sm:text-[13px]"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-[4px] p-0.5 text-muted-foreground transition-colors hover:bg-hover-surface-strong hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {filterControls}
        </div>
      </div>

      <KanbanBoard
        columns={TASK_KANBAN_COLUMNS}
        items={tasks}
        loading={loading}
        error={errorMsg}
        onRetry={onRetry}
        canMove={!readOnly}
        movingItemId={movingTaskId}
        onMoveStatus={onMoveStatus}
        onCardClick={onCardClick}
        emptyTitle={hasActiveFilters ? 'Tidak ada tugas yang sesuai filter' : 'Belum ada data tugas'}
        emptyDescription={
          hasActiveFilters
            ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat papan tugas.'
            : 'Tambahkan tugas pertama lengkap dengan estimasi waktu, prioritas, dan tenggat.'
        }
        emptyAction={emptyAction}
        getCardProps={(task) => {
          const prioMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
          const deadlineHint = getTaskDeadlineBadge(task.due_date, task.status);
          const estHours = Number(task.estimated_hours || 0).toFixed(1);
          return {
            keyPrefix: 'TSK',
            keyId: task.id,
            keyIcon: ClipboardList,
            keyTone: 'info',
            title: task.title,
            subtitle: task.department?.name || task.department?.code || undefined,
            badges: [
              {
                key: `prio-${task.id}`,
                tone: prioMeta.tone,
                label: prioMeta.label,
              },
              ...(task.department?.code
                ? [<IssueKeyChip key={`dept-${task.id}`} code={task.department.code} size="sm" />]
                : []),
            ],
            meta: (
              <span className="inline-flex items-center gap-3 tabular-nums">
                <span>{estHours}j estimasi</span>
                <span>{Number(task.assignments_count ?? 0)} orang</span>
              </span>
            ),
            dueLabel: deadlineHint?.text || formatDate(task.due_date),
            isOverdue: deadlineHint?.tone === 'danger',
            assigneeName: task.creator?.full_name,
          };
        }}
      />
    </div>
  );
}
