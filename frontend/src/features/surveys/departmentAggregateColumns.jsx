import { Progress } from '@/components/ui/progress';
import { IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { getDimensionBadgeMeta, getWorkloadPerceptionMeta } from './surveyMeta';

/**
 * Department-level aggregate columns strictly compliant with NFR-02
 * (no employee identity, individual scores, or raw comments).
 */
export function buildDepartmentAggregateColumns() {
  return [
    {
      accessorKey: 'department_code',
      header: 'Kode Dept',
      size: 115,
      minSize: 90,
      maxSize: 155,
      cell: ({ row }) => {
        const code = row.original.department_code || '-';
        return <IssueKeyChip code={code} size="sm" title={code} />;
      },
    },
    {
      accessorKey: 'department_name',
      header: 'Departemen',
      size: 235,
      minSize: 145,
      maxSize: 380,
      cell: ({ row }) => {
        const name = row.original.department_name || '-';
        return (
          <span className="block truncate text-xs font-medium text-foreground" title={name}>
            {name}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => Number(row.active_employees_count ?? 0),
      id: 'active_employees_count',
      header: 'Pegawai Aktif',
      size: 125,
      minSize: 96,
      maxSize: 180,
      cell: ({ row }) => {
        const count = Number(row.original.active_employees_count ?? 0);
        const label = `${count} pegawai`;
        return (
          <span className="block truncate text-xs text-foreground tabular-nums" title={label}>
            {label}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => Number(row.respondents_count ?? 0),
      id: 'respondents_count',
      header: 'Responden',
      size: 115,
      minSize: 92,
      maxSize: 170,
      cell: ({ row }) => {
        const count = Number(row.original.respondents_count ?? 0);
        const label = `${count} respons`;
        return (
          <span
            className="block truncate text-xs font-medium text-foreground tabular-nums"
            title={label}
          >
            {label}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => Number(row.participation_rate || 0),
      id: 'participation',
      header: 'Partisipasi',
      size: 130,
      minSize: 100,
      maxSize: 200,
      cell: ({ row }) => {
        const rate = Number(row.original.participation_rate || 0);
        const clamped = Math.min(100, Math.max(0, rate));
        const label = `${rate.toFixed(1)}%`;
        return (
          <div className="flex min-w-0 items-center gap-2" title={`Partisipasi ${label}`}>
            <span className="shrink-0 text-xs font-medium text-foreground tabular-nums">
              {label}
            </span>
            <Progress value={clamped} className="h-1.5 min-w-6 flex-1" />
          </div>
        );
      },
    },
    {
      accessorFn: (row) =>
        row.avg_wlb_score !== null && row.avg_wlb_score !== undefined
          ? Number(row.avg_wlb_score)
          : -1,
      id: 'avg_wlb',
      header: 'Rata-rata WLB',
      size: 145,
      minSize: 115,
      maxSize: 220,
      cell: ({ row }) => {
        const raw = row.original.avg_wlb_score;
        if (raw === null || raw === undefined) {
          return <span className="text-xs text-muted-foreground">-</span>;
        }
        const meta = getDimensionBadgeMeta(row.original.converted_wlb_dimension_score);
        const scoreText = `${Number(raw).toFixed(2)} / 5`;
        return (
          <div className="whitespace-nowrap" title={`${scoreText} · ${meta.label}`}>
            <StatusBadge status={meta.status} tone={meta.tone} label={scoreText} />
          </div>
        );
      },
    },
    {
      accessorFn: (row) =>
        row.avg_workload_perception_score !== null &&
        row.avg_workload_perception_score !== undefined
          ? Number(row.avg_workload_perception_score)
          : -1,
      id: 'workload_perception',
      header: 'Persepsi Beban',
      size: 155,
      minSize: 120,
      maxSize: 230,
      cell: ({ row }) => {
        const raw = row.original.avg_workload_perception_score;
        if (raw === null || raw === undefined) {
          return <span className="text-xs text-muted-foreground">-</span>;
        }
        const meta = getWorkloadPerceptionMeta(raw);
        const scoreText = `${Number(raw).toFixed(2)} / 5`;
        return (
          <div className="whitespace-nowrap" title={`${scoreText} · ${meta.hint}`}>
            <StatusBadge status={meta.status} tone={meta.tone} label={scoreText} />
          </div>
        );
      },
    },
  ];
}
