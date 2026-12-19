import { Edit3, Trash2 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { IssueKeyChip, RowActionsMenu } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';

export function createDepartmentColumns({ readOnly, onEdit, onDelete }) {
  const baseColumns = [
    {
      accessorKey: 'code',
      header: 'Kode',
      size: 96,
      minSize: 76,
      maxSize: 160,
      cell: ({ row }) => (
        <IssueKeyChip code={row.original.code} size="sm" title={row.original.code} />
      ),
    },
    {
      accessorKey: 'name',
      header: 'Nama Departemen',
      size: 220,
      minSize: 140,
      maxSize: 420,
      cell: ({ row }) => (
        <span
          className="block truncate text-sm font-medium text-foreground"
          title={row.original.name}
        >
          {row.original.name}
        </span>
      ),
    },
    {
      accessorFn: (row) => row.manager?.full_name || '',
      id: 'manager',
      header: 'Manajer',
      size: 210,
      minSize: 130,
      maxSize: 360,
      cell: ({ row }) => {
        const manager = row.original.manager;
        if (!manager) {
          return <span className="block truncate text-sm text-muted-foreground">-</span>;
        }
        return (
          <div className="flex min-w-0 items-center gap-2">
            <Avatar className="size-7 shrink-0 border border-border">
              <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                {getInitials(manager.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span
                className="truncate text-sm text-foreground"
                title={manager.full_name}
              >
                {manager.full_name}
              </span>
              {manager.employee_code && (
                <IssueKeyChip code={manager.employee_code} size="sm" className="w-fit" />
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorFn: (row) => row.description || '',
      id: 'description',
      header: 'Deskripsi',
      size: 260,
      minSize: 140,
      maxSize: 520,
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
      size: 130,
      minSize: 96,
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
      accessorFn: (row) => Number(row.tasks_count || 0),
      id: 'tasks_count',
      header: 'Tugas',
      size: 96,
      minSize: 76,
      maxSize: 180,
      cell: ({ row }) => {
        const count = Number(row.original.tasks_count || 0);
        return (
          <span
            className="block truncate text-sm text-foreground tabular-nums"
            title={`${count} tugas`}
          >
            {count}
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
        const dept = row.original;
        const inUse =
          Number(dept.employees_count || 0) > 0 || Number(dept.tasks_count || 0) > 0;
        return (
          <RowActionsMenu
            ariaLabel={`Aksi untuk ${dept.name}`}
            items={[
              {
                key: 'edit',
                label: 'Ubah',
                icon: Edit3,
                onSelect: () => onEdit(dept),
              },
              { type: 'separator' },
              {
                key: 'delete',
                label: 'Hapus',
                icon: Trash2,
                variant: 'destructive',
                title: inUse
                  ? 'Masih memiliki relasi aktif (penghapusan ditolak sistem)'
                  : 'Hapus Departemen',
                onSelect: () => onDelete(dept),
              },
            ]}
          />
        );
      },
    });
  }

  return baseColumns;
}
