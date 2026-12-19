import { Edit3, Trash2 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { IssueKeyChip, RowActionsMenu, StatusBadge } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import {
  ASSIGNMENT_STATUS_META,
  PRIORITY_META,
  getAssignmentDeadlineBadge,
} from './taskAssignmentMeta';

export function createTaskAssignmentColumns({ isEmployee, readOnly, onEdit, onDelete }) {
  const cols = [];

  const departmentCol = {
    accessorFn: (row) =>
      isEmployee
        ? row.task?.department?.name || row.employee?.department?.name || '-'
        : row.employee?.department?.name || row.task?.department?.name || '-',
    id: 'department',
    header: 'Departemen',
    size: 165,
    minSize: 110,
    maxSize: 300,
    cell: ({ row }) => {
      const dept = isEmployee
        ? row.original.task?.department || row.original.employee?.department
        : row.original.employee?.department || row.original.task?.department;
      if (!dept) {
        return <span className="text-xs text-muted-foreground">-</span>;
      }
      const label = dept.code ? `${dept.code} · ${dept.name}` : dept.name || '-';
      return (
        <div className="flex min-w-0 items-center gap-1.5" title={label}>
          {dept.code && <IssueKeyChip code={dept.code} size="sm" />}
          <span className="truncate text-xs text-foreground">{dept.name || '-'}</span>
        </div>
      );
    },
  };

  const taskCol = {
    accessorFn: (row) => row.task?.title || '-',
    id: 'task',
    header: 'Tugas',
    size: 270,
    minSize: 165,
    maxSize: 480,
    cell: ({ row }) => {
      const assignment = row.original;
      const title = assignment.task?.title || '-';
      return (
        <div className="flex min-w-0 items-center gap-2">
          <IssueKeyChip prefix="ASG" id={assignment.id} size="sm" />
          <span className="min-w-0 truncate text-xs font-medium text-foreground" title={title}>
            {title}
          </span>
        </div>
      );
    },
  };

  if (!isEmployee) {
    cols.push(
      {
        accessorFn: (row) => row.employee?.full_name || '-',
        id: 'employee',
        header: 'Pegawai',
        size: 225,
        minSize: 150,
        maxSize: 350,
        cell: ({ row }) => {
          const emp = row.original.employee || {};
          const fullName = emp.full_name || '-';
          const code = emp.employee_code || '';
          const tooltip = code ? `${fullName} (${code})` : fullName;
          return (
            <div className="flex min-w-0 items-center gap-2.5" title={tooltip}>
              <Avatar className="size-7 shrink-0 border border-border">
                <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                  {getInitials(emp.full_name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col items-start gap-0.5">
                <span className="max-w-full truncate text-xs font-medium text-foreground">
                  {fullName}
                </span>
                {code && <IssueKeyChip code={code} size="sm" />}
              </div>
            </div>
          );
        },
      },
      departmentCol,
      taskCol
    );
  } else {
    cols.push(taskCol, departmentCol);
  }

  cols.push(
    {
      accessorFn: (row) => Number(row.task?.estimated_hours || 0),
      id: 'estimated_hours',
      header: 'Estimasi',
      size: 105,
      minSize: 84,
      maxSize: 160,
      cell: ({ row }) => {
        const hours = Number(row.original.task?.estimated_hours || 0);
        const label = `${hours.toFixed(1)} jam`;
        return (
          <span
            className="block truncate text-xs font-medium whitespace-nowrap text-foreground tabular-nums"
            title={label}
          >
            {label}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => row.task?.priority || 'medium',
      id: 'priority',
      header: 'Prioritas',
      size: 115,
      minSize: 92,
      maxSize: 175,
      cell: ({ row }) => {
        const meta = PRIORITY_META[row.original.task?.priority] || PRIORITY_META.medium;
        return (
          <div className="whitespace-nowrap">
            <StatusBadge tone={meta.tone} label={meta.label} />
          </div>
        );
      },
    },
    {
      accessorFn: (row) => row.assigner?.full_name || '-',
      id: 'assigner',
      header: 'Ditugaskan Oleh',
      size: 175,
      minSize: 120,
      maxSize: 300,
      cell: ({ row }) => {
        const assignerName = row.original.assigner?.full_name || '-';
        return (
          <span
            className="block truncate text-xs text-foreground"
            title={assignerName !== '-' ? assignerName : undefined}
          >
            {assignerName}
          </span>
        );
      },
    },
    {
      accessorKey: 'assigned_at',
      header: 'Tgl Ditugaskan',
      size: 165,
      minSize: 130,
      maxSize: 230,
      cell: ({ row }) => {
        const formatted = formatDate(row.original.assigned_at);
        return (
          <span
            className="block truncate text-xs whitespace-nowrap text-muted-foreground tabular-nums"
            title={formatted !== '-' ? formatted : undefined}
          >
            {formatted}
          </span>
        );
      },
    },
    {
      accessorKey: 'deadline',
      header: 'Tenggat',
      size: 165,
      minSize: 130,
      maxSize: 230,
      cell: ({ row }) => {
        const item = row.original;
        const deadlineHint = getAssignmentDeadlineBadge(item.deadline, item.status);
        const formatted = formatDate(item.deadline);
        return (
          <span
            title={deadlineHint?.text ? `${formatted} · ${deadlineHint.text}` : formatted}
            className={cn(
              'block truncate text-xs font-medium whitespace-nowrap tabular-nums',
              deadlineHint?.tone === 'danger' ? 'text-danger' : 'text-foreground'
            )}
          >
            {formatted}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => Number(row.work_logs_count ?? 0),
      id: 'work_logs_count',
      header: 'Log Kerja',
      size: 105,
      minSize: 84,
      maxSize: 165,
      cell: ({ row }) => {
        const count = Number(row.original.work_logs_count ?? 0);
        return (
          <span className="block truncate text-xs font-medium whitespace-nowrap text-foreground tabular-nums">
            {count} log
          </span>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      size: 130,
      minSize: 102,
      maxSize: 190,
      cell: ({ row }) => {
        const meta =
          ASSIGNMENT_STATUS_META[row.original.status] || ASSIGNMENT_STATUS_META.assigned;
        return (
          <div className="whitespace-nowrap">
            <StatusBadge tone={meta.tone} label={meta.label} />
          </div>
        );
      },
    }
  );

  if (!readOnly) {
    cols.push({
      id: 'actions',
      header: () => <span className="sr-only">Aksi</span>,
      enableSorting: false,
      enableResizing: false,
      size: 64,
      minSize: 56,
      maxSize: 72,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <RowActionsMenu
            ariaLabel="Menu aksi penugasan"
            items={[
              {
                label: 'Ubah',
                icon: Edit3,
                onSelect: () => onEdit(item),
              },
              {
                label: 'Hapus',
                icon: Trash2,
                variant: 'destructive',
                onSelect: () => onDelete(item),
              },
            ]}
          />
        );
      },
    });
  }

  return cols;
}
