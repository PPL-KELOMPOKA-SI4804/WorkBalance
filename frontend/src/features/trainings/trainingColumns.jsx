import { Edit3, Trash2 } from 'lucide-react';
import {
  IssueKeyChip,
  RowActionsMenu,
  StatusBadge,
} from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getScheduleMeta } from './trainingUtils';

export function buildTrainingColumns({ onEdit, onDelete }) {
  return [
    {
      accessorKey: 'title',
      header: 'Judul Program',
      size: 270,
      minSize: 160,
      maxSize: 480,
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-2" title={row.original.title}>
          <IssueKeyChip prefix="TRN" id={row.original.id} size="sm" />
          <span className="min-w-0 truncate text-sm font-medium text-foreground">
            {row.original.title}
          </span>
        </div>
      ),
    },
    {
      accessorKey: 'category',
      header: 'Kategori',
      size: 185,
      minSize: 125,
      maxSize: 320,
      cell: ({ row }) => {
        const category = row.original.category;
        return (
          <span
            className="block truncate text-sm text-foreground"
            title={category || undefined}
          >
            {category || '-'}
          </span>
        );
      },
    },
    {
      accessorKey: 'provider',
      header: 'Penyelenggara',
      size: 200,
      minSize: 130,
      maxSize: 340,
      cell: ({ row }) => {
        const provider = row.original.provider;
        return (
          <span
            className="block truncate text-sm text-muted-foreground"
            title={provider || undefined}
          >
            {provider || '-'}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => Number(row.duration_hours || 0),
      id: 'duration_hours',
      header: 'Durasi',
      size: 105,
      minSize: 84,
      maxSize: 180,
      cell: ({ row }) => {
        const hours = Number(row.original.duration_hours || 0);
        const formattedHours = Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
        const label = `${formattedHours} jam`;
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
      accessorKey: 'start_date',
      header: 'Tanggal Mulai',
      size: 165,
      minSize: 130,
      maxSize: 240,
      cell: ({ row }) => {
        const formatted = formatDate(row.original.start_date);
        return (
          <span
            className="block truncate text-sm text-foreground tabular-nums"
            title={formatted}
          >
            {formatted}
          </span>
        );
      },
    },
    {
      accessorKey: 'end_date',
      header: 'Tanggal Selesai',
      size: 165,
      minSize: 130,
      maxSize: 240,
      cell: ({ row }) => {
        const formatted = formatDate(row.original.end_date);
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
    {
      accessorFn: (row) => getScheduleMeta(row.start_date, row.end_date).label,
      id: 'schedule_status',
      header: 'Status Jadwal',
      size: 140,
      minSize: 110,
      maxSize: 210,
      cell: ({ row }) => {
        const scheduleMeta = getScheduleMeta(
          row.original.start_date,
          row.original.end_date
        );
        return <StatusBadge tone={scheduleMeta.tone} label={scheduleMeta.label} />;
      },
    },
    {
      accessorFn: (row) => Number(row.participations_count || 0),
      id: 'participations_count',
      header: 'Peserta',
      size: 135,
      minSize: 96,
      maxSize: 220,
      cell: ({ row }) => {
        const total = Number(row.original.participations_count || 0);
        const hasCompleted = row.original.completed_participations_count != null;
        const completed = hasCompleted
          ? Number(row.original.completed_participations_count)
          : 0;
        const label = hasCompleted
          ? `${total} (${completed} selesai)`
          : `${total} peserta`;
        return (
          <span
            className="block truncate text-sm font-medium text-foreground tabular-nums"
            title={
              hasCompleted ? `${total} peserta, ${completed} selesai` : `${total} peserta`
            }
          >
            {label}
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
        const inUse = Number(item.participations_count || 0) > 0;
        return (
          <RowActionsMenu
            ariaLabel={`Aksi untuk ${item.title}`}
            items={[
              {
                key: 'edit',
                label: 'Ubah',
                icon: Edit3,
                onSelect: () => onEdit(item),
              },
              { type: 'separator' },
              {
                key: 'delete',
                label: 'Hapus',
                icon: Trash2,
                variant: 'destructive',
                title: inUse
                  ? 'Masih memiliki peserta terdaftar (penghapusan ditolak sistem)'
                  : 'Hapus Pelatihan',
                onSelect: () => onDelete(item),
              },
            ]}
          />
        );
      },
    },
  ];
}
