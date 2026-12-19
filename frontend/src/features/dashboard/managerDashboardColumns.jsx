import { formatScore } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { IssueKeyChip, StatusBadge } from '@/components/workbalance';

export function buildManagerEmployeeColumns() {
  return [
    {
      accessorKey: 'full_name',
      header: 'Pegawai',
      size: 225,
      minSize: 150,
      maxSize: 380,
      cell: ({ row }) => {
        const emp = row.original;
        return (
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar className="size-7 shrink-0 border border-border">
              <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                {getInitials(emp.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col items-start gap-0.5">
              <span className="max-w-full truncate font-medium text-foreground" title={emp.full_name}>
                {emp.full_name}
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
        row.department
          ? `${row.department.code || ''} ${row.department.name || ''}`.trim()
          : '-',
      id: 'department',
      header: 'Departemen',
      size: 165,
      minSize: 110,
      maxSize: 280,
      cell: ({ row }) => {
        const dept = row.original.department;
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
    {
      accessorKey: 'position_title',
      header: 'Jabatan',
      size: 195,
      minSize: 125,
      maxSize: 320,
      cell: ({ row }) => {
        const title = row.original.position_title || '-';
        return (
          <span className="block truncate text-xs text-muted-foreground" title={title}>
            {title}
          </span>
        );
      },
    },
    {
      accessorKey: 'weekly_hours_total',
      header: 'Jam Mingguan',
      size: 135,
      minSize: 105,
      maxSize: 200,
      cell: ({ row }) => {
        const emp = row.original;
        return (
          <span className="block truncate text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
            {formatScore(emp.weekly_hours_total || 0, '0.0', 1)} / {formatScore(emp.normal_weekly_hours || 0, '0', 0)}j
          </span>
        );
      },
    },
    {
      accessorKey: 'overtime_hours_total',
      header: 'Lembur',
      size: 105,
      minSize: 84,
      maxSize: 160,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
          {formatScore(row.original.overtime_hours_total || 0, '0.0', 1)}j
        </span>
      ),
    },
    {
      accessorKey: 'active_assignments_count',
      header: 'Tugas Aktif',
      size: 115,
      minSize: 90,
      maxSize: 170,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
          {row.original.active_assignments_count ?? 0} tugas
        </span>
      ),
    },
    {
      accessorKey: 'final_score',
      header: 'Skor Akhir',
      size: 105,
      minSize: 84,
      maxSize: 150,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-semibold text-foreground whitespace-nowrap tabular-nums">
          {formatScore(row.original.final_score || 0, '0.0', 1)}
        </span>
      ),
    },
    {
      accessorKey: 'risk_category',
      header: 'Kategori Risiko',
      size: 160,
      minSize: 120,
      maxSize: 220,
      cell: ({ row }) => {
        const emp = row.original;
        return (
          <StatusBadge
            status={emp.is_overridden ? 'override' : emp.risk_category}
            appearance={emp.is_overridden ? 'bold' : 'subtle'}
          />
        );
      },
    },
  ];
}
