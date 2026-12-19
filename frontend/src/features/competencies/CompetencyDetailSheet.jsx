import { Calendar, Edit3 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  EmployeeIdentity,
  FormSheet,
  IssueKeyChip,
  StatusBadge,
} from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { computeGapMetrics, getProgressBarClass } from './competencyUtils';

function AssessmentDetailBody({ assessment }) {
  const detailMetrics = computeGapMetrics(
    assessment.current_level,
    assessment.target_level
  );
  const detailGapStatus = assessment.gap_status || detailMetrics.gapStatus;
  const detailGap = assessment.gap ?? detailMetrics.gap;
  const detailAttainment = Number(
    assessment.attainment_rate ?? detailMetrics.attainmentRate
  );
  const needsTraining = assessment.needs_training ?? detailMetrics.needsTraining;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h4 className="text-base font-bold tracking-[-0.02em] text-foreground">
          {assessment.competency?.name || '-'}
        </h4>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {assessment.competency?.description || 'Belum ada deskripsi kompetensi.'}
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-foreground">
            Level Saat Ini vs Target
          </span>
          <span className="text-xs font-semibold text-foreground tabular-nums">
            Level {assessment.current_level} dari {assessment.target_level}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full rounded-full transition-all duration-200 ${getProgressBarClass(
              detailGapStatus
            )}`}
            style={{ width: `${Math.max(8, Math.min(100, detailAttainment))}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
          <span>
            Kesenjangan:{' '}
            <strong className="font-semibold text-foreground">
              {detailGap === 0 ? '0 level (Tercapai)' : `-${detailGap} level`}
            </strong>
          </span>
          <span>
            Capaian:{' '}
            <strong className="font-semibold text-foreground">
              {detailAttainment.toFixed(1)}%
            </strong>
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-1.5 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
        <p className="text-xs font-semibold text-foreground">
          Arah Tindak Lanjut Pengembangan
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {needsTraining
            ? 'Kompetensi berada di bawah level target. Pertimbangkan penjadwalan program pelatihan terkait atau pendampingan teknis secara suportif.'
            : 'Kompetensi telah memenuhi level target yang ditetapkan. Pertahankan praktik kerja dan pemutakhiran berkala.'}
        </p>
      </div>
    </div>
  );
}

export function CompetencyDetailSheet({
  open,
  onOpenChange,
  assessment,
  loading,
  isEmployeeMode,
  onEdit,
}) {
  const statusKey = assessment
    ? assessment.gap_status ||
      computeGapMetrics(assessment.current_level, assessment.target_level).gapStatus
    : null;

  return (
    <FormSheet
      open={open && Boolean(assessment)}
      onOpenChange={onOpenChange}
      title="Detail Kesenjangan Kompetensi"
      description={assessment?.competency?.name || undefined}
      headerBadge={
        assessment && (
          <>
            <IssueKeyChip
              prefix="CMP"
              id={assessment.competency?.id || assessment.id}
            />
            {statusKey && <StatusBadge status={statusKey} />}
          </>
        )
      }
      metaTitle="Detail Penilaian"
      metaPanel={
        assessment && (
          <div className="flex flex-col gap-4 text-xs">
            {!isEmployeeMode && (
              <>
                <div>
                  <span className="mb-2 block text-[11px] text-muted-foreground">
                    Pegawai
                  </span>
                  <EmployeeIdentity employee={assessment.employee} />
                </div>

                <Separator />
              </>
            )}

            <dl className="flex flex-col gap-3">
              {!isEmployeeMode && (
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-muted-foreground">Departemen</dt>
                  <dd className="flex flex-col items-end gap-0.5 text-right">
                    <div className="flex flex-wrap items-center justify-end gap-1.5 font-medium text-foreground">
                      {assessment.employee?.department?.code && (
                        <IssueKeyChip
                          code={assessment.employee.department.code}
                          size="sm"
                        />
                      )}
                      <span>{assessment.employee?.department?.name || '-'}</span>
                    </div>
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Kategori</dt>
                <dd>
                  <Badge variant="secondary" className="text-xs font-normal">
                    {assessment.competency?.category || '-'}
                  </Badge>
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd>{statusKey && <StatusBadge status={statusKey} />}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Terakhir Dinilai</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                  <Calendar className="size-3.5 text-muted-foreground" />
                  {formatDate(assessment.last_assessed_at)}
                </dd>
              </div>
            </dl>
          </div>
        )
      }
      loading={loading}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          {assessment && (
            <Button
              type="button"
              variant="default"
              onClick={() => {
                const target = assessment;
                onOpenChange(false);
                onEdit(target);
              }}
            >
              <Edit3 className="size-4" data-icon="inline-start" />
              Ubah Penilaian
            </Button>
          )}
        </>
      }
    >
      {assessment && <AssessmentDetailBody assessment={assessment} />}
    </FormSheet>
  );
}
