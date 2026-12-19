import { IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { formatDelta } from './analyticsUtils';

export function buildDepartmentComparisonColumns() {
  return [
    {
      accessorFn: (row) => row.name || '-',
      id: 'department',
      header: 'Departemen',
      size: 225,
      minSize: 155,
      maxSize: 360,
      cell: ({ row }) => {
        const item = row.original;
        const label = item.code ? `${item.code} · ${item.name}` : item.name;
        return (
          <div className="flex min-w-0 items-center gap-2" title={label}>
            {item.code && <IssueKeyChip code={item.code} size="sm" />}
            <span className="min-w-0 truncate text-xs font-medium text-foreground">
              {item.name || '-'}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: 'active_employees_count',
      header: 'Pegawai',
      size: 100,
      minSize: 84,
      maxSize: 140,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-medium text-foreground tabular-nums">
          {row.original.active_employees_count ?? 0} aktif
        </span>
      ),
    },
    {
      accessorKey: 'latest_workload_risk',
      header: 'Workload Risk',
      size: 145,
      minSize: 120,
      maxSize: 210,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="w-10 text-xs font-semibold text-foreground tabular-nums">
            {Number(row.original.latest_workload_risk || 0).toFixed(1)}
          </span>
          <StatusBadge status={row.original.risk_category} />
        </div>
      ),
    },
    {
      accessorKey: 'workload_risk_delta',
      header: 'Delta Risiko',
      size: 115,
      minSize: 96,
      maxSize: 165,
      cell: ({ row }) => {
        const delta = Number(row.original.workload_risk_delta || 0);
        const toneClass =
          delta < 0
            ? 'text-success'
            : delta > 0
              ? 'text-danger'
              : 'text-muted-foreground';
        return (
          <span className={`block truncate text-xs font-semibold tabular-nums ${toneClass}`}>
            {formatDelta(delta)}
          </span>
        );
      },
    },
    {
      accessorKey: 'latest_decent_work_score',
      header: 'Decent Work',
      size: 125,
      minSize: 100,
      maxSize: 180,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-semibold text-foreground tabular-nums">
          {Number(row.original.latest_decent_work_score || 0).toFixed(1)} / 100
        </span>
      ),
    },
    {
      accessorKey: 'decent_work_delta',
      header: 'Delta Skor',
      size: 115,
      minSize: 96,
      maxSize: 165,
      cell: ({ row }) => {
        const delta = Number(row.original.decent_work_delta || 0);
        const toneClass =
          delta > 0
            ? 'text-success'
            : delta < 0
              ? 'text-danger'
              : 'text-muted-foreground';
        return (
          <span className={`block truncate text-xs font-semibold tabular-nums ${toneClass}`}>
            {formatDelta(delta)}
          </span>
        );
      },
    },
    {
      accessorKey: 'high_risk_employees_count',
      header: 'Tinggi / Override',
      size: 150,
      minSize: 125,
      maxSize: 210,
      cell: ({ row }) => (
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {row.original.high_risk_employees_count ?? 0} tinggi ·{' '}
          {row.original.overridden_employees_count ?? 0} override
        </span>
      ),
    },
    {
      accessorKey: 'status_category',
      header: 'Status Kerja Layak',
      size: 155,
      minSize: 125,
      maxSize: 220,
      cell: ({ row }) => <StatusBadge status={row.original.status_category} />,
    },
    {
      accessorKey: 'trend_direction',
      header: 'Arah Tren',
      size: 150,
      minSize: 125,
      maxSize: 210,
      cell: ({ row }) => <StatusBadge status={row.original.trend_direction} />,
    },
  ];
}
