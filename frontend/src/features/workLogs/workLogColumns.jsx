import { Edit3, Trash2 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { IssueKeyChip, RowActionsMenu } from '@/components/workbalance';
import { formatDate, formatDateTime, formatHours } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { cn } from '@/lib/utils';

export function createWorkLogColumns({ isEmployee, readOnly, onEdit, onDelete }) {
  const cols = [
    {
      accessorKey: 'work_date',
      header: 'Tanggal Kerja',
      size: 215,
      minSize: 170,
      maxSize: 270,
      cell: ({ row }) => {
        const formatted = formatDate(row.original.work_date);
        return (
          <div
            className="flex min-w-0 items-center gap-2"
            title={formatted !== '-' ? formatted : undefined}
          >
            <IssueKeyChip prefix="LOG" id={row.original.id} size="sm" />
            <span className="truncate text-xs font-medium whitespace-nowrap text-foreground tabular-nums">
              {formatted}
            </span>
          </div>
        );
      },
    },
  ];

  if (!isEmployee) {
    cols.push(
      {
        accessorFn: (row) => row.employee?.full_name || '-',
        id: 'employee',
        header: 'Pegawai',
        size: 215,
        minSize: 155,
        maxSize: 340,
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
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-xs font-medium text-foreground">{fullName}</span>
                {code && <IssueKeyChip code={code} size="sm" className="w-fit" />}
              </div>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.employee?.department?.name || '-',
        id: 'department',
        header: 'Departemen',
        size: 185,
        minSize: 130,
        maxSize: 300,
        cell: ({ row }) => {
          const dept = row.original.employee?.department;
          if (!dept) {
            return <span className="text-xs text-muted-foreground">-</span>;
          }
          const label = dept.code ? `${dept.code} · ${dept.name}` : dept.name || '-';
          return (
            <div className="flex min-w-0 items-center gap-2" title={label}>
              {dept.code && <IssueKeyChip code={dept.code} size="sm" />}
              <span className="truncate text-xs text-foreground">{dept.name || '-'}</span>
            </div>
          );
        },
      }
    );
  }

  cols.push(
    {
      accessorFn: (row) => row.task_assignment?.task?.title || 'Aktivitas umum',
      id: 'task',
      header: 'Tugas Terkait',
      size: 235,
      minSize: 140,
      maxSize: 460,
      cell: ({ row }) => {
        const title = row.original.task_assignment?.task?.title;
        return (
          <span
            className={cn(
              'block truncate text-xs',
              title ? 'font-medium text-foreground' : 'text-muted-foreground'
            )}
            title={title || 'Aktivitas umum'}
          >
            {title || 'Aktivitas umum'}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => Number(row.hours_spent || 0),
      id: 'hours_spent',
      header: 'Durasi',
      size: 105,
      minSize: 84,
      maxSize: 160,
      cell: ({ row }) => {
        const log = row.original;
        const hoursLabel = formatHours(log.hours_spent);
        const dailyTotal = Number(log.daily_total_hours ?? log.hours_spent ?? 0);
        const dailyLimit = Number(log.daily_limit_hours ?? 8);
        const exceedsDailyNormal = dailyTotal > dailyLimit;

        return (
          <span
            title={
              exceedsDailyNormal
                ? `Total harian ${formatHours(dailyTotal)} (melebihi batas normal ${formatHours(dailyLimit)})`
                : hoursLabel
            }
            className={cn(
              'block truncate text-xs font-medium whitespace-nowrap tabular-nums',
              exceedsDailyNormal ? 'text-warning' : 'text-foreground'
            )}
          >
            {hoursLabel}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => row.activity_description || '',
      id: 'activity_description',
      header: 'Deskripsi Aktivitas',
      size: 280,
      minSize: 150,
      maxSize: 540,
      cell: ({ row }) => {
        const desc = row.original.activity_description?.trim();
        return (
          <span
            className="block truncate text-xs text-muted-foreground"
            title={desc || undefined}
          >
            {desc || '-'}
          </span>
        );
      },
    },
    {
      accessorKey: 'created_at',
      header: 'Dicatat Pada',
      size: 185,
      minSize: 140,
      maxSize: 260,
      cell: ({ row }) => {
        const formatted = formatDateTime(row.original.created_at);
        return (
          <span
            className="block truncate text-xs whitespace-nowrap text-muted-foreground tabular-nums"
            title={formatted !== '-' ? formatted : undefined}
          >
            {formatted}
          </span>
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
        const log = row.original;
        return (
          <RowActionsMenu
            ariaLabel="Menu aksi work log"
            items={[
              {
                label: 'Ubah',
                icon: Edit3,
                onSelect: () => onEdit(log),
              },
              {
                label: 'Hapus',
                icon: Trash2,
                variant: 'destructive',
                onSelect: () => onDelete(log),
              },
            ]}
          />
        );
      },
    });
  }

  return cols;
}
