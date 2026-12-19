import { formatWeek } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { formatNumber } from './workloadRiskUtils';

export function buildWorkloadRiskColumns(isEmployee) {
  const baseColumns = [
    {
      accessorKey: 'period_week',
      header: 'Periode Minggu',
      size: 190,
      minSize: 140,
      maxSize: 270,
      cell: ({ row }) => {
        const weekLabel = formatWeek(row.original.period_week);
        return (
          <span
            className="block truncate text-xs font-medium text-foreground whitespace-nowrap tabular-nums"
            title={weekLabel}
          >
            {weekLabel}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => Number(row.metrics?.weekly_hours_total || 0),
      id: 'weekly_hours',
      header: 'Jam Aktual',
      size: 130,
      minSize: 100,
      maxSize: 195,
      cell: ({ row }) => {
        const m = row.original.metrics || {};
        return (
          <span className="block truncate text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
            {formatNumber(m.weekly_hours_total, 1)} / {formatNumber(m.normal_weekly_hours, 0)}j
          </span>
        );
      },
    },
    {
      accessorKey: 'weekly_hours_score',
      header: 'Skor Waktu',
      size: 110,
      minSize: 86,
      maxSize: 160,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
          {formatNumber(row.original.weekly_hours_score, 1)}
        </span>
      ),
    },
    {
      accessorKey: 'overtime_score',
      header: 'Skor Lembur',
      size: 110,
      minSize: 86,
      maxSize: 160,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
          {formatNumber(row.original.overtime_score, 1)}
        </span>
      ),
    },
    {
      accessorKey: 'task_load_score',
      header: 'Skor Beban',
      size: 110,
      minSize: 86,
      maxSize: 160,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
          {formatNumber(row.original.task_load_score, 1)}
        </span>
      ),
    },
    {
      accessorKey: 'deadline_pressure_score',
      header: 'Skor Tenggat',
      size: 115,
      minSize: 88,
      maxSize: 165,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
          {formatNumber(row.original.deadline_pressure_score, 1)}
        </span>
      ),
    },
    {
      accessorKey: 'final_score',
      header: 'Skor Akhir',
      size: 105,
      minSize: 84,
      maxSize: 155,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-semibold text-foreground whitespace-nowrap tabular-nums">
          {formatNumber(row.original.final_score, 1)}
        </span>
      ),
    },
    {
      accessorKey: 'risk_category',
      header: 'Kategori & PP 35',
      size: 165,
      minSize: 125,
      maxSize: 225,
      cell: ({ row }) => {
        const r = row.original;
        return (
          <StatusBadge
            status={r.is_overridden ? 'override' : r.risk_category}
            appearance={r.is_overridden ? 'bold' : 'subtle'}
          />
        );
      },
    },
  ];

  if (isEmployee) {
    return baseColumns;
  }

  return [
    {
      accessorFn: (row) => row.employee?.full_name || '-',
      id: 'employee',
      header: 'Pegawai',
      size: 225,
      minSize: 150,
      maxSize: 380,
      cell: ({ row }) => {
        const emp = row.original.employee || {};
        return (
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar className="size-7 shrink-0 border border-border">
              <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                {getInitials(emp.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col items-start gap-0.5">
              <span
                className="max-w-full truncate font-medium text-foreground"
                title={emp.full_name || '-'}
              >
                {emp.full_name || '-'}
              </span>
              {emp.employee_code && (
                <IssueKeyChip
                  code={emp.employee_code}
                  size="sm"
                  title={emp.employee_code}
                />
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorFn: (row) =>
        row.employee?.department
          ? `${row.employee.department.code || ''} ${row.employee.department.name || ''}`.trim()
          : '-',
      id: 'department',
      header: 'Departemen',
      size: 165,
      minSize: 110,
      maxSize: 280,
      cell: ({ row }) => {
        const dept = row.original.employee?.department;
        const deptTitle = dept ? [dept.code, dept.name].filter(Boolean).join(' · ') : '-';
        return (
          <div className="flex min-w-0 items-center gap-1.5" title={deptTitle}>
            {dept?.code && <IssueKeyChip code={dept.code} size="sm" />}
            <span className="truncate text-xs font-medium text-foreground">
              {dept?.name || '-'}
            </span>
          </div>
        );
      },
    },
    ...baseColumns,
  ];
}
