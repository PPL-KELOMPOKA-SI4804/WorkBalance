import { Link } from 'react-router-dom';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { formatMonth, formatScore, formatWeek } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import {
  AnimatedNumber,
  FormSheet,
  StatusBadge,
} from '@/components/workbalance';

export default function MetricProvenanceSheet({
  metricKey,
  kpi = {},
  dimensions = [],
  decentWorkMeta,
  workloadBreakdown,
  filtersMeta = {},
  scopeLabel = 'Semua Departemen',
  routePrefix = '/manager',
  onClose,
}) {
  const isWorkload = metricKey === 'workload-risk';
  const isOpen = metricKey === 'workload-risk' || metricKey === 'decent-work';
  const overriddenCount = kpi.overridden_employees_count ?? 0;

  const subIndicators = workloadBreakdown?.sub_indicators || [];
  const wrThresholds = workloadBreakdown?.thresholds || {};
  const dwThresholds = decentWorkMeta?.thresholds || {};

  const dwGood = dwThresholds.good ?? 75;
  const dwNeeds = dwThresholds.needs_attention ?? 50;
  const wrMedium = wrThresholds.medium ?? 40;
  const wrHigh = wrThresholds.high ?? 70;

  return (
    <FormSheet
      open={isOpen}
      onOpenChange={(open) => !open && onClose?.()}
      title={
        isWorkload
          ? 'Asal & Rumus Workload Risk Tim'
          : 'Asal & Rumus Decent Work Score'
      }
      description={
        isWorkload
          ? `${scopeLabel} · ${formatWeek(filtersMeta.period_week)}`
          : `${scopeLabel} · ${formatMonth(filtersMeta.period_month)}`
      }
      headerBadge={
        isOpen &&
        (isWorkload ? (
          <>
            <StatusBadge status={kpi.workload_risk_category || 'low'} />
            {overriddenCount > 0 && (
              <StatusBadge status="override" appearance="bold" />
            )}
          </>
        ) : (
          <StatusBadge status={kpi.decent_work_category || 'needs_attention'} />
        ))
      }
      metaTitle="Konteks Perhitungan"
      metaPanel={
        isOpen && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Cakupan</dt>
              <dd className="text-right font-medium text-foreground">{scopeLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Periode</dt>
              <dd className="text-right font-medium text-foreground tabular-nums">
                {isWorkload
                  ? formatWeek(filtersMeta.period_week)
                  : formatMonth(filtersMeta.period_month)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Pegawai Aktif</dt>
              <dd className="font-semibold text-foreground tabular-nums">
                {kpi.active_employees_count ?? 0} pegawai
              </dd>
            </div>

            <Separator />

            {isWorkload ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Risiko Tinggi</dt>
                  <dd className="font-semibold text-danger tabular-nums">
                    {kpi.high_risk_employees_count ?? 0} pegawai
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Risiko Sedang</dt>
                  <dd className="font-semibold text-warning tabular-nums">
                    {kpi.medium_risk_employees_count ?? 0} pegawai
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Risiko Rendah</dt>
                  <dd className="font-semibold text-success tabular-nums">
                    {kpi.low_risk_employees_count ?? 0} pegawai
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Override PP 35</dt>
                  <dd
                    className={
                      overriddenCount > 0
                        ? 'font-semibold text-danger tabular-nums'
                        : 'font-medium text-foreground tabular-nums'
                    }
                  >
                    {overriddenCount} pegawai
                  </dd>
                </div>

                <Separator />

                <div className="flex flex-col gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                  <p className="font-semibold text-foreground">Ambang Kategori (NFR-07)</p>
                  <p>Rendah: &lt; {wrMedium}</p>
                  <p>
                    Sedang: {wrMedium} - {(wrHigh - 0.1).toFixed(1)}
                  </p>
                  <p>Tinggi: &gt;= {wrHigh}</p>
                </div>

                <div className="flex flex-col gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                  <p className="font-semibold text-foreground">Override PP No. 35/2021</p>
                  <p>Jam mingguan &gt;= {wrThresholds.critical_weekly_hours ?? 55}j</p>
                  <p>Lembur harian &gt; {wrThresholds.max_daily_overtime ?? 4}j</p>
                  <p>Lembur mingguan &gt; {wrThresholds.max_weekly_overtime ?? 18}j</p>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                  <p className="font-semibold text-foreground">Ambang Kategori (NFR-07)</p>
                  <p>Baik: &gt;= {dwGood}</p>
                  <p>
                    Perlu Perhatian: {dwNeeds} - {(dwGood - 0.1).toFixed(1)}
                  </p>
                  <p>Prioritas Tindakan: &lt; {dwNeeds}</p>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Penalti K3 Berat</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    -{decentWorkMeta?.safety_severe_penalty ?? 50} / insiden
                  </dd>
                </div>

                <Separator />

                <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-2.5 text-[11px] leading-relaxed text-muted-foreground">
                  Privasi NFR-02: Data survei hanya dihitung secara agregat (AVG &amp; COUNT), tanpa menampilkan identitas atau komentar individu.
                </p>
              </>
            )}
          </dl>
        )
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
          <Button variant="default" asChild>
            <Link
              to={
                isWorkload
                  ? `${routePrefix}/workload-risk`
                  : `${routePrefix}/analytics-trends`
              }
            >
              {isWorkload ? 'Buka Matriks Risiko' : 'Buka Tren Analitik'}
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </>
      }
    >
      {isOpen && (
        <div className="flex flex-col gap-5">
          {/* Score summary box */}
          <div className="flex items-center justify-between gap-4 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">
                {isWorkload ? 'Rata-rata Workload Risk Tim' : 'Skor Komposit Decent Work'}
              </span>
              <div className="flex items-baseline gap-1.5">
                <AnimatedNumber
                  value={Number(
                    isWorkload
                      ? kpi.avg_workload_risk_score || 0
                      : kpi.decent_work_score || 0
                  )}
                  decimals={1}
                  className="text-3xl leading-none font-bold tracking-[-0.03em] text-foreground tabular-nums"
                />
                <span className="text-xs text-muted-foreground">/ 100</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                {isWorkload
                  ? `Rata-rata aritmetika skor beban kerja dari ${kpi.active_employees_count ?? 0} pegawai aktif pada minggu berjalan.`
                  : 'Rata-rata berbobot 6 dimensi kondisi kerja layak (konfigurasi aktif NFR-07).'}
              </p>
            </div>
            <StatusBadge
              status={
                isWorkload
                  ? overriddenCount > 0
                    ? 'override'
                    : kpi.workload_risk_category || 'low'
                  : kpi.decent_work_category || 'needs_attention'
              }
              appearance={isWorkload && overriddenCount > 0 ? 'bold' : 'subtle'}
            />
          </div>

          {isWorkload && workloadBreakdown?.category_rule_note && (
            <div
              className={
                overriddenCount > 0
                  ? 'flex items-start gap-2.5 rounded-[6px] border border-danger-border bg-[var(--ds-background-danger-subtler)] p-3 text-xs leading-relaxed text-[var(--ds-text-danger-bolder)]'
                  : 'rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3 text-xs leading-relaxed text-muted-foreground'
              }
            >
              {overriddenCount > 0 && (
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              )}
              <span>{workloadBreakdown.category_rule_note}</span>
            </div>
          )}

          {/* Breakdown list */}
          <div className="flex flex-col gap-4">
            <h4 className="text-xs font-semibold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              {isWorkload
                ? 'Rincian 4 Sub-Indikator Rata-rata Tim'
                : 'Rincian 6 Dimensi Decent Work'}
            </h4>

            {isWorkload
              ? subIndicators.map((sub) => (
                  <div
                    key={sub.key}
                    className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-semibold text-foreground">
                          {sub.label}
                        </span>
                        <span className="shrink-0 rounded-[3px] bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                          Bobot {formatScore(sub.weight_pct ?? 25, '0.#', 1)}%
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                        {formatScore(sub.avg_score || 0, '0.0', 1)}
                      </span>
                    </div>
                    <Progress
                      value={Math.min(100, Math.max(0, Number(sub.avg_score || 0)))}
                      className="h-1.5"
                    />
                    <div className="flex flex-col gap-1 text-[11px] leading-relaxed text-muted-foreground tabular-nums">
                      <p>
                        <strong className="font-medium text-foreground">Data tim: </strong>
                        {sub.inputs_summary}
                      </p>
                      <p>
                        <strong className="font-medium text-foreground">Rumus: </strong>
                        {sub.formula}
                      </p>
                      <p>
                        <strong className="font-medium text-foreground">Sumber: </strong>
                        {sub.source}
                      </p>
                    </div>
                  </div>
                ))
              : dimensions.map((dim) => (
                  <div
                    key={dim.key}
                    className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-semibold text-foreground">
                          {dim.label}
                        </span>
                        <span className="shrink-0 rounded-[3px] bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                          Bobot {formatScore(dim.weight_pct ?? 16.7, '0.#', 1)}%
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                        {formatScore(dim.score || 0, '0.0', 1)}
                      </span>
                    </div>
                    <Progress
                      value={Math.min(100, Math.max(0, Number(dim.score || 0)))}
                      className="h-1.5"
                    />
                    <div className="flex flex-col gap-1 text-[11px] leading-relaxed text-muted-foreground tabular-nums">
                      <p>
                        <strong className="font-medium text-foreground">Input aktual: </strong>
                        {dim.inputs_summary || dim.description}
                      </p>
                      {dim.formula && (
                        <p>
                          <strong className="font-medium text-foreground">Rumus: </strong>
                          {dim.formula}
                        </p>
                      )}
                      {dim.source && (
                        <p>
                          <strong className="font-medium text-foreground">Sumber: </strong>
                          {dim.source}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
          </div>
        </div>
      )}
    </FormSheet>
  );
}
