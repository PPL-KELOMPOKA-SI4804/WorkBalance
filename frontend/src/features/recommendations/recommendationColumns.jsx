import { ClipboardCheck, History, ListChecks, Sparkles, Trash2 } from 'lucide-react';
import { formatDate, formatMonth } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IssueKeyChip, StatusBadge, TruncatedText } from '@/components/workbalance';

export function buildRecommendationColumns({ onAdopt }) {
  return [
    {
      accessorFn: (item) => item.target?.name || item.department?.name || '-',
      id: 'target',
      header: 'Target & Departemen',
      size: 215,
      minSize: 150,
      maxSize: 340,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <IssueKeyChip
                prefix="REC"
                id={item.id}
                icon={Sparkles}
                tone="discovery"
                size="sm"
              />
              <TruncatedText
                text={item.target?.name || '-'}
                className="min-w-0 text-xs font-semibold text-foreground"
              />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <Badge variant="outline" className="text-[11px] font-normal">
                {item.target_type === 'department' ? 'Departemen' : 'Pegawai'}
              </Badge>
              {(item.department?.code || item.target?.code) && (
                <IssueKeyChip
                  code={item.department?.code || item.target?.code}
                  size="sm"
                />
              )}
              {item.period && <span>({formatMonth(item.period)})</span>}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'title',
      id: 'recommendation',
      header: 'Pemicu & Saran Tindakan',
      size: 360,
      minSize: 220,
      maxSize: 520,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="min-w-0 space-y-1">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {item.trigger_label}
            </span>
            <TruncatedText
              text={item.title}
              className="block text-xs font-semibold text-foreground"
            />
            <TruncatedText
              text={item.suggested_action}
              className="block text-xs text-muted-foreground"
            />
          </div>
        );
      },
    },
    {
      accessorKey: 'priority',
      header: 'Prioritas',
      size: 120,
      minSize: 95,
      maxSize: 170,
      cell: ({ row }) => <StatusBadge status={row.original.priority} />,
    },
    {
      accessorFn: (item) => (item.is_adopted ? 'adopted' : 'not_adopted'),
      id: 'adoption',
      header: 'Status Adopsi',
      size: 155,
      minSize: 120,
      maxSize: 210,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="flex flex-col items-start gap-1">
            <StatusBadge status={item.is_adopted ? 'adopted' : 'not_adopted'} />
            {item.adopted_actions_count > 0 && (
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {item.adopted_actions_count} tindak lanjut
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      enableResizing: false,
      size: 145,
      minSize: 120,
      maxSize: 175,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <Button
            type="button"
            size="sm"
            variant={item.is_adopted ? 'outline' : 'default'}
            onClick={(event) => {
              event.stopPropagation();
              onAdopt(item);
            }}
          >
            <ClipboardCheck className="size-3.5" />
            {item.is_adopted ? 'Tambah Rencana' : 'Adopsi'}
          </Button>
        );
      },
    },
  ];
}

export function buildActionColumns({ onOpenDetail, onDelete }) {
  return [
    {
      accessorKey: 'title',
      header: 'Rencana Tindak Lanjut',
      size: 320,
      minSize: 200,
      maxSize: 480,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <IssueKeyChip
                prefix="ACT"
                id={item.id}
                icon={ListChecks}
                tone="info"
                size="sm"
              />
              <TruncatedText
                text={item.title}
                className="min-w-0 text-xs font-semibold text-foreground"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge
                tone={item.recommendation_id ? 'discovery' : 'neutral'}
                label={item.recommendation_id ? 'Rekomendasi' : 'Manual'}
              />
              <TruncatedText
                text={item.action_plan}
                className="min-w-0 text-xs text-muted-foreground"
              />
            </div>
          </div>
        );
      },
    },
    {
      accessorFn: (item) => item.pic_employee?.full_name || '-',
      id: 'pic',
      header: 'Departemen & PIC',
      size: 215,
      minSize: 150,
      maxSize: 320,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="min-w-0 space-y-0.5">
            <TruncatedText
              text={item.pic_employee?.full_name || '-'}
              className="block text-xs font-medium text-foreground"
            />
            <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              {item.department?.code && (
                <IssueKeyChip code={item.department.code} size="sm" />
              )}
              <span className="truncate">{item.department?.name || '-'}</span>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'due_date',
      header: 'Tenggat Waktu',
      size: 145,
      minSize: 115,
      maxSize: 200,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="flex flex-col items-start gap-1">
            <span className="text-xs font-medium text-foreground tabular-nums">
              {formatDate(item.due_date)}
            </span>
            {item.is_overdue && (
              <StatusBadge tone="danger" label="Terlambat" appearance="bold" />
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status & Audit',
      size: 150,
      minSize: 120,
      maxSize: 210,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="flex flex-col items-start gap-1">
            <StatusBadge status={item.status} />
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {item.updates_count ?? 0} catatan audit
            </span>
          </div>
        );
      },
    },
    {
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      enableResizing: false,
      size: 185,
      minSize: 165,
      maxSize: 220,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(event) => {
                event.stopPropagation();
                onOpenDetail(item);
              }}
            >
              <History className="size-3.5" />
              Progres &amp; Audit
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Hapus ${item.title}`}
              onClick={(event) => {
                event.stopPropagation();
                onDelete(item);
              }}
            >
              <Trash2 className="size-4 text-danger" />
            </Button>
          </div>
        );
      },
    },
  ];
}
