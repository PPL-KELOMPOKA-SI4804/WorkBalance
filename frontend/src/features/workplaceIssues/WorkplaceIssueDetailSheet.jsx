import { Edit3, Wrench } from 'lucide-react';
import { formatDateTime } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  DepartmentDetailIdentity,
  FormSheet,
  IssueKeyChip,
  ReporterDetailIdentity,
  StatusBadge,
} from '@/components/workbalance';
import { getIssueStatusMeta } from './workplaceIssueMeta';

export function WorkplaceIssueDetailSheet({
  open,
  onOpenChange,
  detailIssue,
  detailLoading,
  canHandle,
  isEmployee,
  onFollowUp,
  onEdit,
}) {
  const detailStatusMeta = detailIssue ? getIssueStatusMeta(detailIssue.status) : null;

  return (
    <FormSheet
      open={open && Boolean(detailIssue)}
      onOpenChange={onOpenChange}
      title="Detail Laporan"
      description={
        detailIssue ? `Dikirim ${formatDateTime(detailIssue.created_at)}` : undefined
      }
      headerBadge={
        detailIssue && (
          <>
            <IssueKeyChip prefix="ISS" id={detailIssue.id} />
            {detailStatusMeta && (
              <StatusBadge
                status={detailStatusMeta.status}
                label={detailStatusMeta.label}
              />
            )}
          </>
        )
      }
      metaTitle="Detail Laporan"
      metaPanel={
        detailIssue && (
          <div className="flex flex-col gap-4 text-xs">
            <div>
              <span className="mb-2 block text-[11px] text-muted-foreground">Pelapor</span>
              <ReporterDetailIdentity reporter={detailIssue.reporter} />
            </div>

            <Separator />

            <div>
              <span className="mb-2 block text-[11px] text-muted-foreground">
                Departemen
              </span>
              <DepartmentDetailIdentity department={detailIssue.department} />
            </div>

            <Separator />

            <dl className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Kategori</dt>
                <dd className="text-right font-semibold text-foreground">
                  {detailIssue.category}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tanggal Dilaporkan</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {formatDateTime(detailIssue.created_at)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tanggal Selesai</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {detailIssue.resolved_at
                    ? formatDateTime(detailIssue.resolved_at)
                    : 'Belum selesai'}
                </dd>
              </div>
            </dl>
          </div>
        )
      }
      loading={detailLoading}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          {canHandle && detailIssue && (
            <Button
              variant="default"
              onClick={() => {
                const target = detailIssue;
                onOpenChange(false);
                onFollowUp(target);
              }}
            >
              <Wrench className="size-4" data-icon="inline-start" />
              Tindak Lanjut
            </Button>
          )}
          {isEmployee && detailIssue?.status === 'open' && (
            <Button
              variant="default"
              onClick={() => {
                const target = detailIssue;
                onOpenChange(false);
                onEdit(target);
              }}
            >
              <Edit3 className="size-4" data-icon="inline-start" />
              Ubah Laporan
            </Button>
          )}
        </>
      }
    >
      {detailIssue && (
        <div className="flex flex-col gap-5">
          {detailStatusMeta && (
            <p className="text-xs text-muted-foreground">{detailStatusMeta.detailText}</p>
          )}

          <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
            <span className="text-xs font-semibold text-foreground">
              Deskripsi Permasalahan
            </span>
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {detailIssue.description}
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
            <span className="text-xs font-semibold text-foreground">
              Catatan &amp; Tindak Lanjut Manajer / HR
            </span>
            <p
              className={
                detailIssue.resolution_notes
                  ? 'text-sm leading-relaxed whitespace-pre-wrap text-foreground'
                  : 'text-sm leading-relaxed text-muted-foreground'
              }
            >
              {detailIssue.resolution_notes ||
                'Belum ada catatan tindak lanjut dari manajer atau HR.'}
            </p>
          </div>
        </div>
      )}
    </FormSheet>
  );
}
