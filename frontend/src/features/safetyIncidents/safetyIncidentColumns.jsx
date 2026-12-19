import { Edit3, ShieldCheck, Trash2 } from 'lucide-react';
import { formatDate, toApiDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { IssueKeyChip, RowActionsMenu, StatusBadge } from '@/components/workbalance';
import { getIncidentStatusMeta, getSeverityMeta } from './safetyIncidentMeta';

export function buildSafetyIncidentColumns({
  isEmployee,
  canHandle,
  openEditSheet,
  openMitigationSheet,
  onDeleteIncident,
}) {
  const cols = [];

  if (!isEmployee) {
    cols.push({
      accessorFn: (row) => row.reporter?.full_name || '-',
      id: 'reporter',
      header: 'Pelapor',
      size: 210,
      minSize: 150,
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
    });
  }

  cols.push(
    {
      accessorFn: (row) => row.department?.name || '-',
      id: 'department',
      header: 'Departemen',
      size: 165,
      minSize: 115,
      maxSize: 290,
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
      accessorFn: (row) => toApiDate(row.incident_date) || '',
      id: 'incident_date',
      header: 'Tanggal Kejadian',
      size: 155,
      minSize: 130,
      maxSize: 220,
      cell: ({ row }) => {
        const formatted = formatDate(row.original.incident_date);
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
      accessorKey: 'location',
      header: 'Lokasi',
      size: 245,
      minSize: 165,
      maxSize: 380,
      cell: ({ row }) => {
        const location = row.original.location || '-';
        return (
          <div className="flex min-w-0 items-center gap-2" title={location}>
            <IssueKeyChip
              prefix="INC"
              id={row.original.id}
              tone={row.original.severity === 'severe' ? 'danger' : 'neutral'}
              size="sm"
            />
            <span className="min-w-0 truncate text-xs font-medium text-foreground">
              {location}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: 'severity',
      header: 'Keparahan',
      size: 120,
      minSize: 100,
      maxSize: 180,
      cell: ({ row }) => {
        const meta = getSeverityMeta(row.original.severity);
        return (
          <div className="whitespace-nowrap">
            <StatusBadge
              status={meta.status}
              label={meta.label}
              appearance={row.original.severity === 'severe' ? 'bold' : 'subtle'}
            />
          </div>
        );
      },
    },
    {
      accessorKey: 'description',
      header: 'Kronologi Insiden',
      size: 290,
      minSize: 170,
      maxSize: 520,
      cell: ({ row }) => (
        <span
          className="block truncate text-xs text-muted-foreground"
          title={row.original.description || '-'}
        >
          {row.original.description || '-'}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      size: 135,
      minSize: 110,
      maxSize: 200,
      cell: ({ row }) => {
        const meta = getIncidentStatusMeta(row.original.status);
        return (
          <div className="whitespace-nowrap">
            <StatusBadge status={meta.status} label={meta.label} />
          </div>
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
        const items = [];

        if (canHandle) {
          items.push({
            key: 'mitigate',
            label: 'Tindak Lanjut K3',
            icon: ShieldCheck,
            onSelect: () => openMitigationSheet(item),
          });
        }

        if (canHandle || item.status === 'reported') {
          items.push({
            key: 'edit',
            label: 'Ubah Laporan',
            icon: Edit3,
            onSelect: () => openEditSheet(item),
          });
        }

        if (item.status === 'reported' || canHandle) {
          items.push({
            key: 'delete',
            label: 'Hapus',
            icon: Trash2,
            variant: 'destructive',
            title:
              item.status !== 'reported'
                ? 'Laporan sedang diinvestigasi/selesai (jejak audit K3 dilindungi)'
                : 'Hapus laporan',
            onSelect: () => onDeleteIncident(item),
          });
        }

        if (items.length === 0) {
          return null;
        }

        return <RowActionsMenu ariaLabel="Aksi insiden K3" items={items} />;
      },
    }
  );

  return cols;
}
