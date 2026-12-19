import { TrendingDown, TrendingUp } from 'lucide-react';
import { formatMonth } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { FormSheet, IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { DIMENSION_LABELS, formatDelta, getScoreTone } from './analyticsUtils';

export function AnalyticsDepartmentDetailSheet({
  selectedDeptRow,
  latestPeriod,
  onClose,
}) {
  return (
    <FormSheet
      open={Boolean(selectedDeptRow)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={selectedDeptRow ? selectedDeptRow.name : 'Rincian Dimensi Departemen'}
      description={
        latestPeriod
          ? `Rincian 6 dimensi Decent Work pada ${formatMonth(latestPeriod)}`
          : undefined
      }
      headerBadge={
        selectedDeptRow && (
          <>
            {selectedDeptRow.code && <IssueKeyChip code={selectedDeptRow.code} />}
            <StatusBadge status={selectedDeptRow.status_category} />
            <StatusBadge status={selectedDeptRow.trend_direction} />
          </>
        )
      }
      metaTitle="Ringkasan Unit"
      metaPanel={
        selectedDeptRow && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Departemen</dt>
              <dd className="text-right font-medium text-foreground">
                {selectedDeptRow.name}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Pegawai Aktif</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {selectedDeptRow.active_employees_count ?? 0} aktif
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Decent Work</dt>
              <dd className="flex items-center gap-1.5 font-semibold text-foreground tabular-nums">
                <span>{Number(selectedDeptRow.latest_decent_work_score || 0).toFixed(1)}</span>
                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                    Number(selectedDeptRow.decent_work_delta || 0) >= 0
                      ? 'text-success'
                      : 'text-danger'
                  }`}
                >
                  {Number(selectedDeptRow.decent_work_delta || 0) >= 0 ? (
                    <TrendingUp className="size-3" />
                  ) : (
                    <TrendingDown className="size-3" />
                  )}
                  {formatDelta(selectedDeptRow.decent_work_delta)}
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Workload Risk</dt>
              <dd className="font-semibold text-foreground tabular-nums">
                {Number(selectedDeptRow.latest_workload_risk || 0).toFixed(1)} (
                {formatDelta(selectedDeptRow.workload_risk_delta)})
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Risiko Tinggi / Override</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {selectedDeptRow.high_risk_employees_count ?? 0} tinggi ·{' '}
                {selectedDeptRow.overridden_employees_count ?? 0} PP 35
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Kategori Risiko</dt>
              <dd>
                <StatusBadge status={selectedDeptRow.risk_category} />
              </dd>
            </div>
          </dl>
        )
      }
      footer={
        <Button variant="outline" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      {selectedDeptRow && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-4">
            <h4 className="text-[11px] font-bold tracking-[0.04em] text-[var(--ds-text-subtlest)] uppercase">
              Komposisi 6 Dimensi Decent Work
            </h4>

            {DIMENSION_LABELS.map(({ key, label }) => {
              const val = Number(selectedDeptRow.dimensions?.[key] ?? 0);
              return (
                <div key={key} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground">{label}</span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {val.toFixed(1)} / 100
                    </span>
                  </div>
                  <Progress value={Math.min(100, Math.max(0, val))} className="h-2" />
                </div>
              );
            })}
          </div>

          <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Ringkasan Kategori Periode Terbaru
              </span>
              <StatusBadge status={getScoreTone(selectedDeptRow.latest_decent_work_score)} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Data disajikan dalam bentuk agregat unit departemen untuk mendukung keputusan
              redistribusi beban kerja dan peningkatan kondisi kerja tanpa mengekspos skor
              survei individu (NFR-02).
            </p>
          </div>
        </div>
      )}
    </FormSheet>
  );
}
