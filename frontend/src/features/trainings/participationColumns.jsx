import { Edit3, Trash2 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  IssueKeyChip,
  RowActionsMenu,
  StatusBadge,
} from '@/components/workbalance';
import { formatDate, toApiDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { getParticipationStatusMeta } from './trainingUtils';

export function buildParticipationColumns({ readOnly, onEdit, onDelete }) {
  const cols = [];

  if (!readOnly) {
    cols.push(
      {
        accessorFn: (row) => row.employee?.full_name || '-',
        id: 'employee',
        header: 'Pegawai',
        size: 215,
        minSize: 145,
        maxSize: 360,
        cell: ({ row }) => {
          const emp = row.original.employee || {};
          const name = emp.full_name || '-';
          const code = emp.employee_code;
          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar className="size-7 shrink-0 border border-border">
                <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                  {getInitials(name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span
                  className="truncate text-xs font-medium text-foreground"
                  title={name}
                >
                  {name}
                </span>
                {code ? (
                  <IssueKeyChip code={code} size="sm" title={code} className="w-fit" />
                ) : (
                  <span className="text-xs text-muted-foreground">-</span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.employee?.department?.name || '-',
        id: 'department',
        header: 'Departemen',
        size: 165,
        minSize: 110,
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
      accessorFn: (row) => row.training?.title || '-',
      id: 'training',
      header: 'Program Pelatihan',
      size: 255,
      minSize: 150,
      maxSize: 440,
      cell: ({ row }) => {
        const title = row.original.training?.title || '-';
        return (
          <div className="flex min-w-0 items-center gap-2" title={title}>
            <IssueKeyChip prefix="PRT" id={row.original.id} size="sm" />
            <span className="min-w-0 truncate text-xs font-medium text-foreground">
              {title}
            </span>
          </div>
        );
      },
    },
    {
      accessorFn: (row) => row.training?.category || '-',
      id: 'category',
      header: 'Kategori',
      size: 175,
      minSize: 120,
      maxSize: 320,
      cell: ({ row }) => {
        const category = row.original.training?.category || '-';
        return (
          <span className="block truncate text-xs text-foreground" title={category}>
            {category}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => row.training?.provider || '-',
      id: 'provider',
      header: 'Penyelenggara',
      size: 190,
      minSize: 125,
      maxSize: 340,
      cell: ({ row }) => {
        const provider = row.original.training?.provider || '-';
        return (
          <span
            className="block truncate text-xs text-muted-foreground"
            title={provider}
          >
            {provider}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => Number(row.training?.duration_hours ?? 0),
      id: 'duration_hours',
      header: 'Durasi',
      size: 105,
      minSize: 84,
      maxSize: 160,
      cell: ({ row }) => {
        const raw = row.original.training?.duration_hours;
        const hours = Number(raw);
        const hasHours = raw !== null && raw !== undefined && Number.isFinite(hours);
        const formatted = hasHours
          ? `${hours % 1 === 0 ? hours : hours.toFixed(1)} jam`
          : '-';
        return (
          <span
            className="block truncate text-xs font-medium text-foreground tabular-nums"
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
      size: 130,
      minSize: 102,
      maxSize: 200,
      cell: ({ row }) => {
        const meta = getParticipationStatusMeta(row.original.status);
        return (
          <div className="whitespace-nowrap">
            <StatusBadge status={meta.status} tone={meta.tone} label={meta.label} />
          </div>
        );
      },
    },
    {
      accessorFn: (row) => toApiDate(row.completion_date) || '',
      id: 'completion_date',
      header: 'Tanggal Lulus',
      size: 165,
      minSize: 130,
      maxSize: 240,
      cell: ({ row }) => {
        const formatted = formatDate(row.original.completion_date);
        return (
          <span
            className="block truncate text-xs text-muted-foreground tabular-nums"
            title={formatted}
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
        const item = row.original;
        const isCompleted = item.status === 'completed';

        return (
          <RowActionsMenu
            ariaLabel="Aksi partisipasi pelatihan"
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
                title: isCompleted
                  ? 'Peserta sudah lulus (riwayat kelulusan dilindungi)'
                  : 'Hapus pendaftaran',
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
