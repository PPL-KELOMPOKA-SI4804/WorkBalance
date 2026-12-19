import { useMemo } from 'react';
import { formatMonth } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import {
  AnimatedNumber,
  DataTable,
  FormSheet,
  IssueKeyChip,
  StatusBadge,
} from '@/components/workbalance';
import { Nfr02PrivacyCue } from './Nfr02PrivacyCue';
import { buildDepartmentAggregateColumns } from './departmentAggregateColumns';
import { getDimensionBadgeMeta } from './surveyMeta';

/**
 * Manager & Admin aggregate detail sheet strictly compliant with NFR-02.
 */
export function SurveyAggregateSheet({ open, onOpenChange, selectedSurvey }) {
  const departmentAggregateColumns = useMemo(
    () => buildDepartmentAggregateColumns(),
    []
  );

  const wlbMeta = selectedSurvey
    ? getDimensionBadgeMeta(selectedSurvey.converted_wlb_dimension_score)
    : null;

  return (
    <FormSheet
      open={open && Boolean(selectedSurvey)}
      onOpenChange={onOpenChange}
      title={
        selectedSurvey
          ? `Agregat Departemen · ${formatMonth(selectedSurvey.period_month)}`
          : 'Agregat Departemen'
      }
      description={selectedSurvey?.title || undefined}
      headerBadge={
        selectedSurvey ? (
          <>
            <IssueKeyChip prefix="SRV" id={selectedSurvey.id} tone="discovery" />
            <StatusBadge
              status={selectedSurvey.is_active ? 'active' : 'inactive'}
              label={selectedSurvey.is_active ? 'Aktif' : 'Ditutup'}
            />
          </>
        ) : undefined
      }
      size="xl"
      loading={!selectedSurvey}
      footer={
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Tutup
        </Button>
      }
    >
      {selectedSurvey && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-center">
              <Nfr02PrivacyCue isEmployee={false} />
            </div>
            {selectedSurvey.description && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {selectedSurvey.description}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-border">
            <div className="flex flex-col gap-2 sm:pr-5">
              <span className="text-xs text-muted-foreground">Partisipasi Periode</span>
              <div className="flex items-baseline justify-between gap-2">
                <AnimatedNumber
                  value={`${Number(selectedSurvey.participation_rate || 0).toFixed(1)}%`}
                  className="text-2xl font-semibold tracking-[-0.02em] text-foreground tabular-nums"
                />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {selectedSurvey.responses_count ?? 0} respons
                </span>
              </div>
              <Progress
                value={Math.min(
                  100,
                  Math.max(0, Number(selectedSurvey.participation_rate || 0))
                )}
                className="h-1.5"
              />
            </div>

            <div className="flex flex-col gap-2 sm:px-5">
              <span className="text-xs text-muted-foreground">Rata-rata WLB</span>
              <div className="flex items-baseline gap-1">
                <AnimatedNumber
                  value={
                    selectedSurvey.avg_wlb_score !== null &&
                    selectedSurvey.avg_wlb_score !== undefined
                      ? Number(selectedSurvey.avg_wlb_score).toFixed(2)
                      : '-'
                  }
                  className="text-2xl font-semibold tracking-[-0.02em] text-foreground tabular-nums"
                />
                <span className="text-xs text-muted-foreground tabular-nums">/ 5</span>
              </div>
              {wlbMeta && (
                <div className="flex">
                  <StatusBadge
                    status={wlbMeta.status}
                    tone={wlbMeta.tone}
                    label={wlbMeta.label}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:pl-5">
              <span className="text-xs text-muted-foreground">Persepsi Beban Kerja</span>
              <div className="flex items-baseline gap-1">
                <AnimatedNumber
                  value={
                    selectedSurvey.avg_workload_perception_score !== null &&
                    selectedSurvey.avg_workload_perception_score !== undefined
                      ? Number(selectedSurvey.avg_workload_perception_score).toFixed(2)
                      : '-'
                  }
                  className="text-2xl font-semibold tracking-[-0.02em] text-foreground tabular-nums"
                />
                <span className="text-xs text-muted-foreground tabular-nums">/ 5</span>
              </div>
              {selectedSurvey.avg_workload_perception_score !== null &&
                selectedSurvey.avg_workload_perception_score !== undefined && (
                  <Progress
                    value={Math.min(
                      100,
                      Math.max(
                        0,
                        (Number(selectedSurvey.avg_workload_perception_score) / 5) * 100
                      )
                    )}
                    className="h-1.5"
                  />
                )}
            </div>
          </div>

          <Separator />

          <DataTable
            title="Agregat per Departemen"
            countLabel="departemen"
            columns={departmentAggregateColumns}
            data={selectedSurvey.department_aggregates || []}
            searchable={false}
            pageSize={20}
            className="[&_td]:px-3 [&_th]:px-3"
            emptyTitle="Belum ada data agregat departemen"
            emptyDescription="Statistik agregat akan muncul setelah pegawai mengirimkan respons pada periode survei ini."
          />
        </div>
      )}
    </FormSheet>
  );
}
