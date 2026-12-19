<?php

namespace App\Services\Analytics;

use App\Models\DecentWorkScore;
use App\Models\Department;
use App\Models\SafetyIncident;
use App\Models\WorkloadRisk;
use App\Models\WorkLog;
use App\Models\WorkplaceIssue;
use App\Services\DecentWork\DecentWorkConfigProvider;
use Illuminate\Support\Collection;

class TrendSeriesAggregator
{
    public function __construct(private readonly DecentWorkConfigProvider $configProvider) {}

    /**
     * Build monthly trend points and department-month matrix across all periods in window.
     *
     * @param  array<string, mixed>  $datasets
     * @param  list<string>  $monthsList
     * @return array{monthly_trends: array<int, array<string, mixed>>, matrix: array<string, array<string, mixed>>}
     */
    public function buildMonthlySeries(array $datasets, array $monthsList): array
    {
        $weights = $this->configProvider->getNormalizedWeights();
        $matrix = [];
        $monthlyTrends = [];

        foreach ($monthsList as $month) {
            $deptSnapshots = [];
            $monthRiskRows = collect();

            foreach ($datasets['scoped_departments'] as $dept) {
                $deptRisks = $this->collectDeptMonthRisks($datasets, $dept->id, $month);
                $monthRiskRows = $monthRiskRows->merge($deptRisks);
                $snapshot = $this->buildDepartmentMonthSnapshot($dept, $month, $datasets, $deptRisks, $weights);
                $deptSnapshots[] = $snapshot;
                $matrix[$dept->id.'|'.$month] = $snapshot;
            }

            $monthlyTrends[] = $this->buildMonthlyPoint($month, collect($deptSnapshots), $monthRiskRows, $datasets);
        }

        return ['monthly_trends' => $monthlyTrends, 'matrix' => $matrix];
    }

    /**
     * Build chronological weekly trend series from persisted WorkloadRisk snapshots.
     *
     * @param  Collection<int, WorkloadRisk>  $persistedRisks
     * @return array<int, array<string, mixed>>
     */
    public function buildWeeklySeries(Collection $persistedRisks): array
    {
        return $persistedRisks
            ->groupBy('period_week')
            ->sortKeys()
            ->map(function (Collection $rows, string $periodWeek): array {
                $avgRisk = round((float) $rows->avg('final_score'), 1);
                $overriddenCount = $rows->where('is_overridden', true)->count();

                return [
                    'period_week' => $periodWeek,
                    'period_month' => (string) $rows->first()->period_month,
                    'avg_workload_risk_score' => $avgRisk,
                    'risk_category' => $this->configProvider->resolveRiskCategory($avgRisk, $overriddenCount),
                    'avg_weekly_hours_score' => round((float) $rows->avg('weekly_hours_score'), 1),
                    'avg_overtime_score' => round((float) $rows->avg('overtime_score'), 1),
                    'avg_task_load_score' => round((float) $rows->avg('task_load_score'), 1),
                    'avg_deadline_pressure_score' => round((float) $rows->avg('deadline_pressure_score'), 1),
                    'high_risk_count' => $rows->where('risk_category', 'high')->count(),
                    'medium_risk_count' => $rows->where('risk_category', 'medium')->count(),
                    'low_risk_count' => $rows->where('risk_category', 'low')->count(),
                    'overridden_count' => $overriddenCount,
                    'employees_count' => $rows->count(),
                ];
            })
            ->values()->all();
    }

    /**
     * Build latest-vs-previous period comparison for each scoped department.
     *
     * @param  Collection<int, Department>  $departments
     * @param  array<string, array<string, mixed>>  $matrix
     * @return array<int, array<string, mixed>>
     */
    public function buildDepartmentComparison(
        Collection $departments,
        array $matrix,
        string $latestPeriod,
        string $previousPeriod
    ): array {
        return $departments->map(function (Department $dept) use ($matrix, $latestPeriod, $previousPeriod): array {
            $latest = $matrix[$dept->id.'|'.$latestPeriod] ?? [];
            $prev = $matrix[$dept->id.'|'.$previousPeriod] ?? [];

            $latestDw = (float) ($latest['decent_work_score'] ?? 0.0);
            $prevDw = (float) ($prev['decent_work_score'] ?? 0.0);
            $dwDelta = round($latestDw - $prevDw, 1);

            $latestRisk = (float) ($latest['avg_workload_risk_score'] ?? 0.0);
            $prevRisk = (float) ($prev['avg_workload_risk_score'] ?? 0.0);
            $riskDelta = round($latestRisk - $prevRisk, 1);

            return [
                'department_id' => $dept->id,
                'code' => $dept->code,
                'name' => $dept->name,
                'active_employees_count' => (int) ($dept->active_employees_count ?? 0),
                'latest_workload_risk' => $latestRisk,
                'previous_workload_risk' => $prevRisk,
                'workload_risk_delta' => $riskDelta,
                'latest_decent_work_score' => $latestDw,
                'previous_decent_work_score' => $prevDw,
                'decent_work_delta' => $dwDelta,
                'risk_category' => $latest['risk_category'] ?? 'low',
                'status_category' => $latest['status_category'] ?? 'action_priority',
                'high_risk_employees_count' => (int) ($latest['high_risk_employees_count'] ?? 0),
                'overridden_employees_count' => (int) ($latest['overridden_employees_count'] ?? 0),
                'trend_direction' => $this->resolveDirection($dwDelta, $riskDelta),
                'dimensions' => [
                    'dim_workload_score' => (float) ($latest['dim_workload_score'] ?? 0.0),
                    'dim_wlb_score' => (float) ($latest['dim_wlb_score'] ?? 0.0),
                    'dim_compensation_score' => (float) ($latest['dim_compensation_score'] ?? 0.0),
                    'dim_safety_score' => (float) ($latest['dim_safety_score'] ?? 0.0),
                    'dim_voice_score' => (float) ($latest['dim_voice_score'] ?? 0.0),
                    'dim_competency_score' => (float) ($latest['dim_competency_score'] ?? 0.0),
                ],
            ];
        })->values()->all();
    }

    /**
     * Build overall period comparison summary from monthly trends and department deltas.
     *
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>
     */
    public function buildSummary(array $context): array
    {
        $trends = $context['monthly_trends'];
        $latest = $trends[count($trends) - 1];
        $prev = $trends[count($trends) - 2];
        $comp = collect($context['department_comparison']);

        return [
            'period_from' => $context['period_from'],
            'period_to' => $context['latest_period'],
            'months_count' => $context['months_count'],
            'granularity' => $context['granularity'],
            'latest_period' => $context['latest_period'],
            'previous_period' => $context['previous_period'],
            'latest_decent_work_score' => (float) $latest['decent_work_score'],
            'previous_decent_work_score' => (float) $prev['decent_work_score'],
            'decent_work_delta' => round((float) $latest['decent_work_score'] - (float) $prev['decent_work_score'], 1),
            'latest_status_category' => $latest['status_category'],
            'latest_workload_risk' => (float) $latest['avg_workload_risk_score'],
            'previous_workload_risk' => (float) $prev['avg_workload_risk_score'],
            'workload_risk_delta' => round((float) $latest['avg_workload_risk_score'] - (float) $prev['avg_workload_risk_score'], 1),
            'latest_risk_category' => $latest['risk_category'],
            'total_high_risk_latest' => (int) $latest['high_risk_count'],
            'total_overridden_latest' => (int) $latest['overridden_count'],
            'improving_departments_count' => $comp->where('trend_direction', 'improving')->count(),
            'stable_departments_count' => $comp->where('trend_direction', 'stable')->count(),
            'declining_departments_count' => $comp->where('trend_direction', 'declining')->count(),
        ];
    }

    /**
     * @param  array<string, mixed>  $datasets
     * @return Collection<int, WorkloadRisk>
     */
    private function collectDeptMonthRisks(array $datasets, int $deptId, string $month): Collection
    {
        $deptRiskRows = collect();
        foreach ($datasets['emp_ids_by_dept']->get($deptId, []) as $employeeId) {
            $rows = $datasets['risks_by_emp_month']->get($employeeId.'|'.$month);
            if ($rows && $rows->isNotEmpty()) {
                $deptRiskRows->push($rows->sortByDesc('period_week')->first());
            }
        }

        return $deptRiskRows;
    }

    /**
     * @param  array<string, mixed>  $datasets
     * @param  Collection<int, WorkloadRisk>  $deptRisks
     * @param  array<string, float>  $weights
     * @return array<string, mixed>
     */
    private function buildDepartmentMonthSnapshot(
        Department $dept,
        string $month,
        array $datasets,
        Collection $deptRisks,
        array $weights
    ): array {
        $dwRecord = $datasets['persisted_dw']->get($dept->id.'|'.$month);
        if ($dwRecord) {
            $dims = $this->extractStoredDimensions($dwRecord);
            $finalDw = round((float) $dwRecord->final_score, 1);
            $statusCat = (string) $dwRecord->status_category;
        } else {
            [$dims, $finalDw, $statusCat] = $this->computeFallbackMonthDimensions($dept->id, $month, $datasets, $deptRisks, $weights);
        }

        $avgRisk = $deptRisks->isNotEmpty()
            ? round((float) $deptRisks->avg('final_score'), 1)
            : ($dwRecord ? round(max(0.0, 100.0 - (float) $dwRecord->dim_workload_score), 1) : 0.0);
        $overridden = $deptRisks->where('is_overridden', true)->count();

        return array_merge($dims, [
            'department_id' => $dept->id,
            'period_month' => $month,
            'decent_work_score' => $finalDw,
            'status_category' => $statusCat,
            'avg_workload_risk_score' => $avgRisk,
            'risk_category' => $this->configProvider->resolveRiskCategory($avgRisk, $overridden),
            'high_risk_employees_count' => $deptRisks->where('risk_category', 'high')->count(),
            'overridden_employees_count' => $overridden,
        ]);
    }

    /**
     * @return array<string, float>
     */
    private function extractStoredDimensions(DecentWorkScore $row): array
    {
        return [
            'dim_workload_score' => round((float) $row->dim_workload_score, 1),
            'dim_wlb_score' => round((float) $row->dim_wlb_score, 1),
            'dim_compensation_score' => round((float) $row->dim_compensation_score, 1),
            'dim_safety_score' => round((float) $row->dim_safety_score, 1),
            'dim_voice_score' => round((float) $row->dim_voice_score, 1),
            'dim_competency_score' => round((float) $row->dim_competency_score, 1),
        ];
    }

    /**
     * @param  array<string, mixed>  $datasets
     * @param  Collection<int, WorkloadRisk>  $deptRisks
     * @param  array<string, float>  $weights
     * @return array{0: array<string, float>, 1: float, 2: string}
     */
    private function computeFallbackMonthDimensions(
        int $deptId,
        string $month,
        array $datasets,
        Collection $deptRisks,
        array $weights
    ): array {
        $deptIssues = $datasets['issues']->filter(fn (WorkplaceIssue $issue) => $issue->department_id === $deptId && $issue->created_at?->format('Y-m') === $month);
        $deptIncidents = $datasets['incidents']->filter(fn (SafetyIncident $incident) => $incident->department_id === $deptId && $incident->incident_date?->format('Y-m') === $month);
        $surveyAgg = $datasets['survey_stats']->get($deptId.'|'.$month);
        $surveyCount = (int) ($surveyAgg->responses_count ?? 0);

        if ($deptRisks->isEmpty() && $deptIssues->isEmpty() && $deptIncidents->isEmpty() && $surveyCount === 0) {
            return [[
                'dim_workload_score' => 0.0, 'dim_wlb_score' => 0.0, 'dim_compensation_score' => 0.0,
                'dim_safety_score' => 0.0, 'dim_voice_score' => 0.0, 'dim_competency_score' => 0.0,
            ], 0.0, 'action_priority'];
        }

        $deptEmpIds = $datasets['emp_ids_by_dept']->get($deptId, []);
        $deptEmpCount = count($deptEmpIds);
        $avgRisk = $deptRisks->isNotEmpty() ? (float) $deptRisks->avg('final_score') : 0.0;
        $dimWorkload = round(max(0.0, 100.0 - $avgRisk), 1);
        $dimWlb = $surveyCount > 0 ? round(max(0.0, min(100.0, (((float) $surveyAgg->avg_wlb - 1.0) / 4.0) * 100.0)), 1) : 0.0;

        $compCount = $datasets['compensations']->where('period_month', $month)->whereIn('employee_id', $deptEmpIds)->unique('employee_id')->count();
        $dimComp = $deptEmpCount > 0 ? round(($compCount / $deptEmpCount) * 100.0, 1) : 0.0;

        $incTotal = $deptIncidents->count();
        $incResRate = $incTotal > 0 ? ($deptIncidents->where('status', 'resolved')->count() / $incTotal) * 100.0 : 100.0;
        $dimSafety = round((max(0.0, 100.0 - (50.0 * $deptIncidents->where('severity', 'severe')->count())) + $incResRate) / 2.0, 1);

        $issTotal = $deptIssues->count();
        $issResRate = $issTotal > 0 ? ($deptIssues->where('status', 'resolved')->count() / $issTotal) * 100.0 : 100.0;
        $partRate = $deptEmpCount > 0 ? min(100.0, ($surveyCount / $deptEmpCount) * 100.0) : 0.0;
        $dimVoice = round(($issResRate + $partRate) / 2.0, 1);

        $trainPct = $deptEmpCount > 0 ? (count(array_intersect($deptEmpIds, $datasets['trained_emp_ids'])) / $deptEmpCount) * 100.0 : 0.0;
        $compRows = $datasets['competencies']->whereIn('employee_id', $deptEmpIds);
        $compMetPct = $compRows->count() > 0 ? ($compRows->filter(fn ($row) => $row->current_level >= $row->target_level)->count() / $compRows->count()) * 100.0 : 0.0;
        $dimCompetency = round(($trainPct + $compMetPct) / 2.0, 1);

        $dims = [
            'dim_workload_score' => $dimWorkload,
            'dim_wlb_score' => $dimWlb,
            'dim_compensation_score' => $dimComp,
            'dim_safety_score' => $dimSafety,
            'dim_voice_score' => $dimVoice,
            'dim_competency_score' => $dimCompetency,
        ];
        $final = round(
            ($dimWorkload * $weights['workload']) + ($dimWlb * $weights['wlb']) + ($dimComp * $weights['compensation'])
            + ($dimSafety * $weights['safety']) + ($dimVoice * $weights['voice']) + ($dimCompetency * $weights['competency']),
            1
        );

        return [$dims, $final, $this->configProvider->resolveStatusCategory($final)];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $snapshots
     * @param  Collection<int, WorkloadRisk>  $monthRisks
     * @param  array<string, mixed>  $datasets
     * @return array<string, mixed>
     */
    private function buildMonthlyPoint(string $month, Collection $snapshots, Collection $monthRisks, array $datasets): array
    {
        $hasSnapshots = $snapshots->isNotEmpty();
        $hasAnyDw = $snapshots->contains(fn (array $snap) => $snap['decent_work_score'] > 0);
        $avgDw = $hasSnapshots ? round((float) $snapshots->avg('decent_work_score'), 1) : 0.0;
        $avgRisk = $monthRisks->isNotEmpty()
            ? round((float) $monthRisks->avg('final_score'), 1)
            : ($hasSnapshots ? round((float) $snapshots->avg('avg_workload_risk_score'), 1) : 0.0);
        $overridden = $monthRisks->where('is_overridden', true)->count();

        $avgDim = fn (string $key): float => $hasSnapshots ? round((float) $snapshots->avg($key), 1) : 0.0;

        return [
            'period_month' => $month,
            'decent_work_score' => $avgDw,
            'status_category' => $hasAnyDw ? $this->configProvider->resolveStatusCategory($avgDw) : 'action_priority',
            'avg_workload_risk_score' => $avgRisk,
            'risk_category' => $this->configProvider->resolveRiskCategory($avgRisk, $overridden),
            'dim_workload_score' => $avgDim('dim_workload_score'),
            'dim_wlb_score' => $avgDim('dim_wlb_score'),
            'dim_compensation_score' => $avgDim('dim_compensation_score'),
            'dim_safety_score' => $avgDim('dim_safety_score'),
            'dim_voice_score' => $avgDim('dim_voice_score'),
            'dim_competency_score' => $avgDim('dim_competency_score'),
            'high_risk_count' => $monthRisks->where('risk_category', 'high')->count(),
            'medium_risk_count' => $monthRisks->where('risk_category', 'medium')->count(),
            'low_risk_count' => $monthRisks->where('risk_category', 'low')->count(),
            'overridden_count' => $overridden,
            'assessed_employees_count' => $monthRisks->count(),
            'total_work_hours' => round((float) $datasets['work_logs']->filter(fn (WorkLog $log) => $log->work_date?->format('Y-m') === $month)->sum('hours_spent'), 1),
            'issues_count' => $datasets['issues']->filter(fn (WorkplaceIssue $issue) => $issue->created_at?->format('Y-m') === $month)->count(),
            'safety_incidents_count' => $datasets['incidents']->filter(fn (SafetyIncident $inc) => $inc->incident_date?->format('Y-m') === $month)->count(),
            'survey_responses_count' => (int) $datasets['scoped_departments']->sum(fn (Department $dept) => (int) ($datasets['survey_stats']->get($dept->id.'|'.$month)->responses_count ?? 0)),
        ];
    }

    private function resolveDirection(float $dwDelta, float $riskDelta): string
    {
        if ($dwDelta >= 1.5 || ($dwDelta >= 0.0 && $riskDelta <= -2.0)) {
            return 'improving';
        }
        if ($dwDelta <= -1.5 || $riskDelta >= 2.0) {
            return 'declining';
        }

        return 'stable';
    }
}
