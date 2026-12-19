import { IssueKeyChip, StatusBadge } from '@/components/workbalance';

export function buildDepartmentSummaryColumns() {
  return [
    {
      accessorFn: (row) => row.name || '-',
      id: 'department',
      header: 'Departemen',
      size: 210,
      minSize: 150,
      maxSize: 340,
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
      size: 95,
      minSize: 80,
      maxSize: 130,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-medium text-foreground tabular-nums">
          {row.original.active_employees_count ?? 0} aktif
        </span>
      ),
    },
    {
      accessorKey: 'decent_work_score',
      header: 'Decent Work',
      size: 115,
      minSize: 95,
      maxSize: 160,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-semibold text-foreground tabular-nums">
          {Number(row.original.decent_work_score || 0).toFixed(1)}
        </span>
      ),
    },
    {
      accessorKey: 'dim_workload_score',
      header: 'Beban Kerja',
      size: 110,
      minSize: 95,
      maxSize: 150,
      cell: ({ row }) => (
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {Number(row.original.dim_workload_score || 0).toFixed(1)}
        </span>
      ),
    },
    {
      accessorKey: 'dim_wlb_score',
      header: 'WLB (NFR-02)',
      size: 115,
      minSize: 95,
      maxSize: 160,
      cell: ({ row }) => (
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {Number(row.original.dim_wlb_score || 0).toFixed(1)}
        </span>
      ),
    },
    {
      accessorKey: 'dim_compensation_score',
      header: 'Kompensasi',
      size: 110,
      minSize: 95,
      maxSize: 150,
      cell: ({ row }) => (
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {Number(row.original.dim_compensation_score || 0).toFixed(1)}
        </span>
      ),
    },
    {
      accessorKey: 'dim_safety_score',
      header: 'Skor K3',
      size: 95,
      minSize: 85,
      maxSize: 140,
      cell: ({ row }) => (
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {Number(row.original.dim_safety_score || 0).toFixed(1)}
        </span>
      ),
    },
    {
      accessorKey: 'dim_voice_score',
      header: 'Suara Pekerja',
      size: 115,
      minSize: 95,
      maxSize: 160,
      cell: ({ row }) => (
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {Number(row.original.dim_voice_score || 0).toFixed(1)}
        </span>
      ),
    },
    {
      accessorKey: 'dim_competency_score',
      header: 'Kompetensi',
      size: 110,
      minSize: 95,
      maxSize: 150,
      cell: ({ row }) => (
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {Number(row.original.dim_competency_score || 0).toFixed(1)}
        </span>
      ),
    },
    {
      accessorKey: 'avg_workload_risk',
      header: 'Workload Risk',
      size: 120,
      minSize: 100,
      maxSize: 160,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-medium text-foreground tabular-nums">
          {Number(row.original.avg_workload_risk || 0).toFixed(1)}
        </span>
      ),
    },
    {
      accessorKey: 'status_category',
      header: 'Status',
      size: 145,
      minSize: 120,
      maxSize: 200,
      cell: ({ row }) => <StatusBadge status={row.original.status_category} />,
    },
  ];
}

export function buildRiskHighlightColumns() {
  return [
    {
      accessorKey: 'full_name',
      header: 'Pegawai',
      size: 210,
      minSize: 150,
      maxSize: 320,
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <span className="max-w-full truncate text-xs font-medium text-foreground">
            {row.original.full_name}
          </span>
          {row.original.employee_code && (
            <IssueKeyChip code={row.original.employee_code} size="sm" />
          )}
        </div>
      ),
    },
    {
      accessorKey: 'department_name',
      header: 'Departemen',
      size: 185,
      minSize: 130,
      maxSize: 280,
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-1.5">
          {row.original.department_code && (
            <IssueKeyChip code={row.original.department_code} size="sm" />
          )}
          <span className="truncate text-xs text-foreground">
            {row.original.department_name}
          </span>
        </div>
      ),
    },
    {
      accessorKey: 'final_score',
      header: 'Skor Risiko',
      size: 115,
      minSize: 95,
      maxSize: 160,
      cell: ({ row }) => (
        <span className="block truncate text-xs font-semibold text-foreground tabular-nums">
          {Number(row.original.final_score || 0).toFixed(1)}
        </span>
      ),
    },
    {
      accessorKey: 'risk_category',
      header: 'Kategori',
      size: 145,
      minSize: 115,
      maxSize: 195,
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={row.original.risk_category} />
          {row.original.is_overridden && (
            <StatusBadge status="override" label="PP 35" appearance="bold" />
          )}
        </div>
      ),
    },
    {
      accessorKey: 'recommendation_note',
      header: 'Arah Tindak Lanjut',
      size: 280,
      minSize: 170,
      maxSize: 440,
      cell: ({ row }) => (
        <span
          className="block truncate text-xs text-muted-foreground"
          title={row.original.recommendation_note}
        >
          {row.original.recommendation_note}
        </span>
      ),
    },
  ];
}
