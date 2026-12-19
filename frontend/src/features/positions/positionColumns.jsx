import { Edit3, Trash2 } from 'lucide-react';
import { IssueKeyChip, RowActionsMenu, StatusBadge } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getLevelTone } from './positionMeta';

export function createPositionColumns({ readOnly, onEdit, onDelete }) {
  const baseColumns = [
    {
      accessorKey: 'title',
      header: 'Nama Jabatan',
      size: 240,
      minSize: 150,
      maxSize: 420,
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-2" title={row.original.title}>
          <IssueKeyChip prefix="POS" id={row.original.id} size="sm" />
          <span className="min-w-0 truncate text-sm font-medium text-foreground">
            {row.original.title}
          </span>
        </div>
      ),
    },
    {
      accessorKey: 'level',
      header: 'Level',
      size: 145,
      minSize: 105,
      maxSize: 220,
      cell: ({ row }) => {
        const level = row.original.level;
        if (!level) {
          return <span className="block truncate text-sm text-muted-foreground">-</span>;
        }
        return (
          <StatusBadge
            tone={getLevelTone(level)}
            label={level}
            showDot={false}
            className="max-w-full truncate"
          />
        );
      },
    },
    {
      accessorFn: (row) => row.description || '',
      id: 'description',
      header: 'Deskripsi',
      size: 320,
      minSize: 160,
      maxSize: 560,
      cell: ({ row }) => {
        const desc = row.original.description;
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
      accessorFn: (row) => Number(row.employees_count || 0),
      id: 'employees_count',
      header: 'Pegawai',
      size: 140,
      minSize: 100,
      maxSize: 220,
      cell: ({ row }) => {
        const total = Number(row.original.employees_count || 0);
        const hasActiveCount = row.original.active_employees_count != null;
        const label = hasActiveCount
          ? `${Number(row.original.active_employees_count)} / ${total} aktif`
          : `${total}`;
        return (
          <span
            className="block truncate text-sm font-medium text-foreground tabular-nums"
            title={label}
          >
            {label}
          </span>
        );
      },
    },
    {
      accessorKey: 'created_at',
      header: 'Dibuat',
      size: 165,
      minSize: 130,
      maxSize: 240,
      cell: ({ row }) => {
        const formatted = formatDate(row.original.created_at);
        return (
          <span
            className="block truncate text-sm text-muted-foreground tabular-nums"
            title={formatted}
          >
            {formatted}
          </span>
        );
      },
    },
  ];

  if (!readOnly) {
    baseColumns.push({
      id: 'actions',
      header: () => <span className="sr-only">Aksi</span>,
      enableSorting: false,
      enableResizing: false,
      size: 64,
      minSize: 56,
      maxSize: 72,
      cell: ({ row }) => {
        const pos = row.original;
        const inUse = Number(pos.employees_count || 0) > 0;
        return (
          <RowActionsMenu
            ariaLabel={`Aksi untuk ${pos.title}`}
            items={[
              {
                key: 'edit',
                label: 'Ubah',
                icon: Edit3,
                onSelect: () => onEdit(pos),
              },
              { type: 'separator' },
              {
                key: 'delete',
                label: 'Hapus',
                icon: Trash2,
                variant: 'destructive',
                title: inUse
                  ? 'Masih digunakan oleh pegawai (penghapusan ditolak sistem)'
                  : 'Hapus Jabatan',
                onSelect: () => onDelete(pos),
              },
            ]}
          />
        );
      },
    });
  }

  return baseColumns;
}
