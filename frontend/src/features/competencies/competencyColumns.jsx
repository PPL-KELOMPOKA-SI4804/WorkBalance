import { Edit3, Trash2 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  IssueKeyChip,
  RowActionsMenu,
  StatusBadge,
} from '@/components/workbalance';
import { formatDate, toApiDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { computeGapMetrics, getProgressBarClass } from './competencyUtils';

export function buildAssessmentColumns({ isEmployeeMode, onEdit, onDelete }) {
  const cols = [];

  if (!isEmployeeMode) {
    cols.push(
      {
        accessorFn: (row) => row.employee?.full_name || '-',
        id: 'employee',
        header: 'Pegawai',
        size: 215,
        minSize: 150,
        maxSize: 360,
        cell: ({ row }) => {
          const emp = row.original.employee || {};
          const name = emp.full_name || '-';
          const code = emp.employee_code || '';
          const tooltip = code ? `${name} (${code})` : name;
          return (
            <div className="flex min-w-0 items-center gap-2.5" title={tooltip}>
              <Avatar className="size-7 shrink-0 border border-border">
                <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                  {getInitials(name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col items-start gap-0.5">
                <span className="max-w-full truncate text-xs font-medium text-foreground">
                  {name}
                </span>
                {code && <IssueKeyChip code={code} size="sm" />}
              </div>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.employee?.department?.name || '-',
        id: 'department',
        header: 'Departemen',
        size: 180,
        minSize: 120,
        maxSize: 300,
        cell: ({ row }) => {
          const dept = row.original.employee?.department;
          if (!dept) {
            return <span className="text-xs text-muted-foreground">-</span>;
          }
          const label = dept.code ? `${dept.code} · ${dept.name}` : dept.name || '-';
          return (
            <div className="flex min-w-0 items-center gap-1.5" title={label}>
              {dept.code && <IssueKeyChip code={dept.code} size="sm" />}
              <span className="min-w-0 truncate text-xs text-foreground">
                {dept.name || '-'}
              </span>
            </div>
          );
        },
      }
    );
  }

  cols.push(
    {
      accessorFn: (row) => row.competency?.name || '-',
      id: 'competency',
      header: 'Kompetensi',
      size: 275,
      minSize: 175,
      maxSize: 440,
      cell: ({ row }) => {
        const name = row.original.competency?.name || '-';
        const compId = row.original.competency?.id || row.original.id;
        return (
          <div className="flex min-w-0 items-center gap-2" title={name}>
            <IssueKeyChip prefix="CMP" id={compId} size="sm" />
            <span className="min-w-0 truncate text-xs font-medium text-foreground">
              {name}
            </span>
          </div>
        );
      },
    },
    {
      accessorFn: (row) => row.competency?.category || '-',
      id: 'category',
      header: 'Kategori',
      size: 145,
      minSize: 105,
      maxSize: 240,
      cell: ({ row }) => {
        const cat = row.original.competency?.category || '-';
        return (
          <Badge
            variant="secondary"
            className="max-w-full truncate text-xs font-normal"
            title={cat}
          >
            {cat}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'current_level',
      id: 'current_level',
      header: 'Level Saat Ini',
      size: 145,
      minSize: 115,
      maxSize: 220,
      cell: ({ row }) => {
        const metrics = computeGapMetrics(
          row.original.current_level,
          row.original.target_level
        );
        const widthPct = row.original.attainment_rate ?? metrics.attainmentRate;
        const statusKey = row.original.gap_status || metrics.gapStatus;

        return (
          <div className="flex items-center gap-2">
            <span className="w-9 shrink-0 text-xs font-semibold text-foreground tabular-nums">
              {metrics.current} / {metrics.target}
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full transition-all duration-200 ${getProgressBarClass(statusKey)}`}
                style={{ width: `${Math.max(8, Math.min(100, Number(widthPct)))}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      accessorFn: (row) =>
        Number(row.gap ?? Math.max(0, (row.target_level || 0) - (row.current_level || 0))),
      id: 'gap',
      header: 'Kesenjangan',
      size: 120,
      minSize: 96,
      maxSize: 180,
      cell: ({ row }) => {
        const gapVal =
          row.original.gap ??
          Math.max(0, (row.original.target_level || 0) - (row.original.current_level || 0));
        const text = gapVal === 0 ? '0 (Tercapai)' : `-${gapVal} level`;
        return (
          <span
            className={`block truncate text-xs font-medium tabular-nums ${
              gapVal === 0 ? 'text-success' : gapVal >= 2 ? 'text-danger' : 'text-warning'
            }`}
            title={text}
          >
            {text}
          </span>
        );
      },
    },
    {
      accessorFn: (row) =>
        row.gap_status || computeGapMetrics(row.current_level, row.target_level).gapStatus,
      id: 'gap_status',
      header: 'Status',
      size: 165,
      minSize: 130,
      maxSize: 240,
      cell: ({ row }) => {
        const statusKey =
          row.original.gap_status ||
          computeGapMetrics(row.original.current_level, row.original.target_level).gapStatus;
        return (
          <div className="whitespace-nowrap">
            <StatusBadge status={statusKey} />
          </div>
        );
      },
    },
    {
      accessorFn: (row) => toApiDate(row.last_assessed_at) || '',
      id: 'last_assessed_at',
      header: 'Terakhir Dinilai',
      size: 155,
      minSize: 125,
      maxSize: 220,
      cell: ({ row }) => {
        const formatted = formatDate(row.original.last_assessed_at);
        return (
          <span
            className="block truncate text-xs text-muted-foreground tabular-nums"
            title={formatted}
          >
            {formatted}
          </span>
        );
      },
    },
    {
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
            ariaLabel="Aksi penilaian kompetensi"
            items={[
              {
                key: 'edit',
                label: 'Ubah Penilaian',
                icon: Edit3,
                onSelect: () => onEdit(item),
              },
              {
                key: 'delete',
                label: 'Hapus',
                icon: Trash2,
                variant: 'destructive',
                onSelect: () => onDelete(item),
              },
            ]}
          />
        );
      },
    }
  );

  return cols;
}

export function buildCatalogColumns({ onEdit, onDelete }) {
  return [
    {
      accessorKey: 'name',
      header: 'Nama Kompetensi',
      size: 285,
      minSize: 180,
      maxSize: 440,
      cell: ({ row }) => {
        const name = row.original.name || '-';
        return (
          <div className="flex min-w-0 items-center gap-2" title={name}>
            <IssueKeyChip prefix="CMP" id={row.original.id} size="sm" />
            <span className="min-w-0 truncate text-xs font-medium text-foreground">
              {name}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: 'category',
      header: 'Kategori',
      size: 155,
      minSize: 110,
      maxSize: 240,
      cell: ({ row }) => (
        <Badge variant="secondary" className="text-xs font-normal">
          {row.original.category || '-'}
        </Badge>
      ),
    },
    {
      accessorKey: 'description',
      header: 'Deskripsi',
      size: 320,
      minSize: 180,
      maxSize: 560,
      cell: ({ row }) => {
        const desc = row.original.description || '-';
        return (
          <span className="block truncate text-xs text-muted-foreground" title={desc}>
            {desc}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => Number(row.employee_competencies_count ?? 0),
      id: 'employee_competencies_count',
      header: 'Penilaian Terkait',
      size: 145,
      minSize: 115,
      maxSize: 200,
      cell: ({ row }) => {
        const count = Number(row.original.employee_competencies_count ?? 0);
        return (
          <span className="block truncate text-xs font-medium text-foreground tabular-nums">
            {count} catatan
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Aksi</span>,
      enableSorting: false,
      enableResizing: false,
      size: 64,
      minSize: 56,
      maxSize: 72,
      cell: ({ row }) => {
        const item = row.original;
        const inUse = Number(item.employee_competencies_count ?? 0) > 0;
        return (
          <RowActionsMenu
            ariaLabel="Aksi katalog kompetensi"
            items={[
              {
                key: 'edit',
                label: 'Ubah',
                icon: Edit3,
                onSelect: () => onEdit(item),
              },
              {
                key: 'delete',
                label: 'Hapus',
                icon: Trash2,
                variant: 'destructive',
                title: inUse
                  ? 'Masih digunakan oleh penilaian pegawai'
                  : 'Hapus kompetensi',
                onSelect: () => onDelete(item),
              },
            ]}
          />
        );
      },
    },
  ];
}
