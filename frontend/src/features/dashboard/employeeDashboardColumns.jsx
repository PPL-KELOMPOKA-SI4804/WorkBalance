import { formatDate, formatScore } from '@/lib/format';
import { IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { getDeadlineBadge, PRIORITY_META } from './dashboardUtils';

export function buildEmployeeAssignmentColumns() {
  return [
    {
      accessorFn: (row) => row.task?.title || `Penugasan #${row.id}`,
      id: 'title',
      header: 'Tugas',
      size: 270,
      minSize: 150,
      maxSize: 460,
      cell: ({ row }) => {
        const item = row.original;
        const title = item.task?.title || `Penugasan #${item.id}`;
        return (
          <div className="flex min-w-0 items-center gap-2" title={title}>
            <IssueKeyChip prefix="ASG" id={item.id} size="sm" />
            <span className="truncate font-medium text-foreground">
              {title}
            </span>
          </div>
        );
      },
    },
    {
      accessorFn: (row) => row.task?.priority || 'medium',
      id: 'priority',
      header: 'Prioritas',
      size: 120,
      minSize: 95,
      maxSize: 170,
      cell: ({ row }) => {
        const meta = PRIORITY_META[row.original.task?.priority] || PRIORITY_META.medium;
        return <StatusBadge tone={meta.tone} label={meta.label} />;
      },
    },
    {
      accessorFn: (row) => Number(row.task?.estimated_hours || 0),
      id: 'estimated_hours',
      header: 'Estimasi',
      size: 110,
      minSize: 86,
      maxSize: 165,
      cell: ({ row }) => {
        const hours = row.original.task?.estimated_hours;
        return (
          <span className="block truncate text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
            {hours != null ? `${formatScore(hours || 0, '0.0', 1)} jam` : '-'}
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
        const formatted = formatDate(row.original.deadline);
        return (
          <span
            className="block truncate text-xs text-foreground whitespace-nowrap tabular-nums"
            title={formatted}
          >
            {formatted}
          </span>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      size: 135,
      minSize: 105,
      maxSize: 200,
      cell: ({ row }) => {
        const item = row.original;
        const urgency = getDeadlineBadge(item.deadline, item.status);
        if (urgency) {
          return <StatusBadge tone={urgency.tone} label={urgency.label} />;
        }
        return (
          <StatusBadge
            status={item.status === 'assigned' ? 'open' : item.status}
            label={
              item.status === 'assigned'
                ? 'Ditugaskan'
                : item.status === 'in_progress'
                  ? 'Dikerjakan'
                  : undefined
            }
          />
        );
      },
    },
  ];
}
