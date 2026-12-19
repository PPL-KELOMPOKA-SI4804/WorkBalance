import { ClipboardCheck, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { IssueKeyChip, KanbanBoard } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import {
  ASSIGNMENT_KANBAN_COLUMNS,
  PRIORITY_META,
  getAssignmentDeadlineBadge,
} from './taskAssignmentMeta';

export default function TaskAssignmentBoardSection({
  assignments,
  loading,
  errorMsg,
  onRetry,
  readOnly,
  isEmployee,
  movingAssignmentId,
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
              Papan Kanban Penugasan
            </h3>
            <span className="inline-flex h-5 items-center rounded-[4px] bg-secondary px-1.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
              {assignments.length} penugasan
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
              id="assignments-board-search"
              name="assignments_board_search"
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari tugas atau pegawai..."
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
        columns={ASSIGNMENT_KANBAN_COLUMNS}
        items={assignments}
        loading={loading}
        error={errorMsg}
        onRetry={onRetry}
        canMove={!readOnly}
        movingItemId={movingAssignmentId}
        onMoveStatus={onMoveStatus}
        onCardClick={onCardClick}
        emptyTitle={
          hasActiveFilters ? 'Tidak ada penugasan yang sesuai filter' : 'Belum ada penugasan pekerjaan'
        }
        emptyDescription={
          hasActiveFilters
            ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat papan penugasan.'
            : readOnly
              ? 'Belum ada tugas yang ditetapkan kepada Anda pada periode ini.'
              : 'Tetapkan tugas kepada pegawai lengkap dengan tenggat waktu untuk memulai distribusi beban kerja.'
        }
        emptyAction={emptyAction}
        getCardProps={(item) => {
          const prioMeta = PRIORITY_META[item.task?.priority] || PRIORITY_META.medium;
          const deadlineHint = getAssignmentDeadlineBadge(item.deadline, item.status);
          const dept = isEmployee
            ? item.task?.department || item.employee?.department
            : item.employee?.department || item.task?.department;
          const estHours = Number(item.task?.estimated_hours || 0).toFixed(1);
          return {
            keyPrefix: 'ASG',
            keyId: item.id,
            keyIcon: ClipboardCheck,
            keyTone: 'info',
            title: item.task?.title || `Penugasan #${item.id}`,
            subtitle: dept?.name || undefined,
            badges: [
              {
                key: `prio-${item.id}`,
                tone: prioMeta.tone,
                label: prioMeta.label,
              },
              ...(dept?.code
                ? [<IssueKeyChip key={`dept-${item.id}`} code={dept.code} size="sm" />]
                : []),
            ],
            meta: (
              <span className="inline-flex items-center gap-3 tabular-nums">
                <span>{estHours}j estimasi</span>
                <span>{Number(item.work_logs_count ?? 0)} log</span>
              </span>
            ),
            dueLabel: deadlineHint?.text || formatDate(item.deadline),
            isOverdue: deadlineHint?.tone === 'danger',
            assigneeName: item.employee?.full_name,
            assigneeCode: item.employee?.employee_code,
          };
        }}
      />
    </div>
  );
}
