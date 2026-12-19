import { Calendar, Edit3, MapPin, ShieldCheck } from 'lucide-react';
import { formatDate, formatDateTime } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  DepartmentDetailIdentity,
  FormSheet,
  IssueKeyChip,
  ReporterDetailIdentity,
  StatusBadge,
} from '@/components/workbalance';
import { getIncidentStatusMeta, getSeverityMeta } from './safetyIncidentMeta';

export function SafetyIncidentDetailSheet({
  open,
  onOpenChange,
  detailIncident,
  detailLoading,
  canHandle,
  isEmployee,
  onMitigate,
  onEdit,
}) {
  const detailSeverityMeta = detailIncident
    ? getSeverityMeta(detailIncident.severity)
    : null;
  const detailStatusMeta = detailIncident
    ? getIncidentStatusMeta(detailIncident.status)
    : null;

  return (
    <FormSheet
      open={open && Boolean(detailIncident)}
      onOpenChange={onOpenChange}
      title="Detail Laporan Insiden K3"
      description={
        detailIncident ? `Dicatat ${formatDateTime(detailIncident.created_at)}` : undefined
      }
      headerBadge={
        detailIncident && (
          <>
            <IssueKeyChip
              prefix="INC"
              id={detailIncident.id}
              tone={detailIncident.severity === 'severe' ? 'danger' : 'neutral'}
            />
            {detailStatusMeta && (
              <StatusBadge
                status={detailStatusMeta.status}
                label={detailStatusMeta.label}
              />
            )}
            {detailSeverityMeta && (
              <StatusBadge
                status={detailSeverityMeta.status}
                label={`Keparahan: ${detailSeverityMeta.label}`}
                appearance={detailIncident.severity === 'severe' ? 'bold' : 'subtle'}
              />
            )}
          </>
        )
      }
      metaTitle="Detail Insiden K3"
      metaPanel={
        detailIncident && (
          <div className="flex flex-col gap-4 text-xs">
            <div>
              <span className="mb-2 block text-[11px] text-muted-foreground">Pelapor</span>
              <ReporterDetailIdentity reporter={detailIncident.reporter} />
            </div>

            <Separator />

            <div>
              <span className="mb-2 block text-[11px] text-muted-foreground">
                Departemen
              </span>
              <DepartmentDetailIdentity department={detailIncident.department} />
            </div>

            <Separator />

            <dl className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tanggal Kejadian</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                  <Calendar className="size-3.5 text-muted-foreground" />
                  {formatDate(detailIncident.incident_date)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Keparahan</dt>
                <dd>
                  {detailSeverityMeta && (
                    <StatusBadge
                      status={detailSeverityMeta.status}
                      label={detailSeverityMeta.label}
                      appearance={detailIncident.severity === 'severe' ? 'bold' : 'subtle'}
                    />
                  )}
                </dd>
              </div>

              <div className="flex flex-col gap-1 pt-1">
                <dt className="text-muted-foreground">Progres Penanganan</dt>
                <dd className="leading-relaxed text-foreground">
                  {detailStatusMeta?.detailText || '-'}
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
          {canHandle && detailIncident && (
            <Button
              variant="default"
              onClick={() => {
                const target = detailIncident;
                onOpenChange(false);
                onMitigate(target);
              }}
            >
              <ShieldCheck className="size-4" data-icon="inline-start" />
              Tindak Lanjut K3
            </Button>
          )}
          {isEmployee && detailIncident?.status === 'reported' && (
            <Button
              variant="default"
              onClick={() => {
                const target = detailIncident;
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
      {detailIncident && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-2 text-base font-bold tracking-[-0.02em] text-foreground">
            <MapPin className="size-4 shrink-0 text-primary" />
            <span>{detailIncident.location}</span>
          </div>

          <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
            <span className="text-xs font-semibold text-foreground">
              Kronologi &amp; Deskripsi Insiden K3
            </span>
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {detailIncident.description}
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
            <span className="text-xs font-semibold text-foreground">
              Evaluasi Keparahan
            </span>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {detailSeverityMeta?.detailText || '-'}
            </p>
          </div>
        </div>
      )}
    </FormSheet>
  );
}
