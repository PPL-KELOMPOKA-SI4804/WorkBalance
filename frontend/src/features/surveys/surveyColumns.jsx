import { Edit3, Trash2 } from 'lucide-react';
import { formatDate, formatMonth } from '@/lib/format';
import { IssueKeyChip, RowActionsMenu, StatusBadge } from '@/components/workbalance';

export function buildSurveyColumns({
  isEmployee,
  openEditSurveySheet,
  openResponseSheet,
  onDeleteSurvey,
}) {
  const baseCols = [
    {
      accessorKey: 'title',
      header: 'Judul Survei',
      size: 285,
      minSize: 185,
      maxSize: 460,
      cell: ({ row }) => {
        const title = row.original.title || '-';
        return (
          <div className="flex min-w-0 items-center gap-2" title={title}>
            <IssueKeyChip
              prefix="SRV"
              id={row.original.id}
              tone="discovery"
              size="sm"
            />
            <span className="truncate text-xs font-medium text-foreground">
              {title}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: 'period_month',
      header: 'Periode',
      size: 155,
      minSize: 120,
      maxSize: 220,
      cell: ({ row }) => {
        const period = formatMonth(row.original.period_month);
        return (
          <span
            className="block truncate text-xs font-medium text-foreground tabular-nums"
            title={period}
          >
            {period}
          </span>
        );
      },
    },
    {
      accessorFn: (row) => row.description || '',
      id: 'description',
      header: 'Deskripsi',
      size: 260,
      minSize: 140,
      maxSize: 440,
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
      accessorFn: (row) => (row.is_active ? 1 : 0),
      id: 'status',
      header: 'Status',
      size: 120,
      minSize: 96,
      maxSize: 180,
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <StatusBadge
            status={row.original.is_active ? 'active' : 'inactive'}
            label={row.original.is_active ? 'Aktif' : 'Ditutup'}
          />
        </div>
      ),
    },
  ];

  const createdAtCol = {
    accessorFn: (row) => row.created_at || '',
    id: 'created_at',
    header: 'Dibuat',
    size: 165,
    minSize: 130,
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
  };

  if (isEmployee) {
    return [
      ...baseCols,
      {
        accessorFn: (row) => (row.my_response ? 1 : 0),
        id: 'my_participation',
        header: 'Status Saya',
        size: 140,
        minSize: 110,
        maxSize: 200,
        cell: ({ row }) => {
          const hasResponded = Boolean(row.original.my_response);
          return (
            <div className="whitespace-nowrap">
              <StatusBadge
                status={hasResponded ? 'completed' : 'pending'}
                label={hasResponded ? 'Sudah diisi' : 'Belum diisi'}
              />
            </div>
          );
        },
      },
      {
        accessorFn: (row) =>
          row.my_response ? Number(row.my_response.work_life_balance_score || 0) : -1,
        id: 'my_scores',
        header: 'Skor Saya',
        size: 150,
        minSize: 115,
        maxSize: 240,
        cell: ({ row }) => {
          const resp = row.original.my_response;
          if (!resp) {
            return <span className="text-xs text-muted-foreground">-</span>;
          }
          const scoreLabel = `WLB ${resp.work_life_balance_score}/5 · Beban ${resp.workload_perception_score}/5`;
          return (
            <span
              className="block truncate text-xs font-medium text-foreground tabular-nums"
              title={scoreLabel}
            >
              {scoreLabel}
            </span>
          );
        },
      },
      createdAtCol,
      {
        id: 'actions',
        header: () => <span className="sr-only">Aksi</span>,
        enableSorting: false,
        enableResizing: false,
        size: 64,
        minSize: 56,
        maxSize: 72,
        cell: ({ row }) => {
          const survey = row.original;
          if (!survey.is_active) {
            return null;
          }
          return (
            <RowActionsMenu
              ariaLabel="Aksi survei"
              items={[
                {
                  key: 'respond',
                  label: survey.my_response ? 'Perbarui Jawaban' : 'Isi Survei',
                  icon: Edit3,
                  onSelect: () => openResponseSheet(survey),
                },
              ]}
            />
          );
        },
      },
    ];
  }

  // Manager & Admin view: STRICTLY AGGREGATED METRICS (NFR-02)
  return [
    ...baseCols,
    {
      accessorFn: (row) => Number(row.responses_count || 0),
      id: 'participation',
      header: 'Partisipasi',
      size: 165,
      minSize: 125,
      maxSize: 260,
      cell: ({ row }) => {
        const survey = row.original;
        const respondents = Number(survey.responses_count ?? 0);
        const rate = Number(survey.participation_rate || 0);
        const summaryText = `${respondents} responden (${rate.toFixed(1)}%)`;

        return (
          <span
            className="block truncate text-xs text-foreground tabular-nums"
            title={summaryText}
          >
            <span className="font-medium">{respondents} responden</span>{' '}
            <span className="text-muted-foreground">({rate.toFixed(1)}%)</span>
          </span>
        );
      },
    },
    createdAtCol,
    {
      id: 'actions',
      header: () => <span className="sr-only">Aksi</span>,
      enableSorting: false,
      enableResizing: false,
      size: 64,
      minSize: 56,
      maxSize: 72,
      cell: ({ row }) => {
        const survey = row.original;
        const hasResponses = Number(survey.responses_count || 0) > 0;
        return (
          <RowActionsMenu
            ariaLabel="Aksi periode survei"
            items={[
              {
                key: 'edit',
                label: 'Ubah',
                icon: Edit3,
                onSelect: () => openEditSurveySheet(survey),
              },
              {
                key: 'delete',
                label: 'Hapus',
                icon: Trash2,
                variant: 'destructive',
                title: hasResponses
                  ? 'Sudah memiliki respons (penghapusan dilindungi sistem)'
                  : 'Hapus survei',
                onSelect: () => onDeleteSurvey(survey),
              },
            ]}
          />
        );
      },
    },
  ];
}
