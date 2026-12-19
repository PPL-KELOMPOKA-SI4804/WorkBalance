import { Edit3, Trash2, Wrench } from 'lucide-react';
import { formatDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { IssueKeyChip, RowActionsMenu, StatusBadge } from '@/components/workbalance';
import { getIssueStatusMeta } from './workplaceIssueMeta';

export function buildWorkplaceIssueColumns({
  canHandle,
  isEmployee,
  openEditSheet,
  openFollowUpSheet,
  onDeleteIssue,
}) {
  return [
    {
      accessorKey: 'category',
      header: 'Kategori',
      size: 225,
      minSize: 155,
      maxSize: 340,
      cell: ({ row }) => {
        const category = row.original.category || '-';
        return (
          <div className="flex min-w-0 items-center gap-2" title={category}>
            <IssueKeyChip prefix="ISS" id={row.original.id} size="sm" />
            <span className="min-w-0 truncate text-xs font-medium text-foreground">
              {category}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: 'description',
      header: 'Deskripsi Masalah',
      size: 275,
      minSize: 150,
      maxSize: 480,
      cell: ({ row }) => {
        const description = row.original.description;
        return (
          <span
            className="block truncate text-xs text-muted-foreground"
            title={description || undefined}
          >
            {description || '-'}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => row.reporter?.full_name || '-',
      id: 'reporter',
      header: 'Pelapor',
      size: 215,
      minSize: 145,
      maxSize: 340,
      cell: ({ row }) => {
        const rep = row.original.reporter || {};
        const name = rep.full_name || '-';
        const code = rep.employee_code || '';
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
      accessorFn: (row) => row.department?.name || '-',
      id: 'department',
      header: 'Departemen',
      size: 185,
      minSize: 125,
      maxSize: 300,
      cell: ({ row }) => {
        const dept = row.original.department;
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
    },
    {
      accessorKey: 'status',
      header: 'Status',
      size: 130,
      minSize: 102,
      maxSize: 200,
      cell: ({ row }) => {
        const meta = getIssueStatusMeta(row.original.status);
        return (
          <div className="whitespace-nowrap">
            <StatusBadge status={meta.status} label={meta.label} />
          </div>
        );
      },
    },
    {
      accessorFn: (row) => row.resolution_notes || '',
      id: 'resolution_notes',
      header: 'Catatan Resolusi',
      size: 240,
      minSize: 140,
      maxSize: 440,
      cell: ({ row }) => {
        const notes = row.original.resolution_notes;
        return (
          <span
            className="block truncate text-xs text-muted-foreground"
            title={notes || undefined}
          >
            {notes || '-'}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => row.created_at || '',
      id: 'created_at',
      header: 'Dilaporkan',
      size: 175,
      minSize: 135,
      maxSize: 240,
      cell: ({ row }) => {
        const formatted = formatDate(row.original.created_at);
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
      accessorFn: (row) => row.resolved_at || '',
      id: 'resolved_at',
      header: 'Selesai',
      size: 165,
      minSize: 130,
      maxSize: 240,
      cell: ({ row }) => {
        const formatted = row.original.resolved_at
          ? formatDate(row.original.resolved_at)
          : '-';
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
        const issue = row.original;
        const isOpen = issue.status === 'open';

        return (
          <RowActionsMenu
            ariaLabel="Aksi laporan masalah"
            items={[
              {
                key: 'follow-up',
                label: 'Tindak Lanjut',
                icon: Wrench,
                hidden: !canHandle,
                onSelect: () => openFollowUpSheet(issue),
              },
              {
                key: 'edit',
                label: 'Ubah',
                icon: Edit3,
                hidden: !(isEmployee && isOpen),
                onSelect: () => openEditSheet(issue),
              },
              {
                key: 'delete',
                label: 'Hapus',
                icon: Trash2,
                variant: 'destructive',
                hidden: !isOpen,
                onSelect: () => onDeleteIssue(issue),
              },
            ]}
          />
        );
      },
    },
  ];
}
