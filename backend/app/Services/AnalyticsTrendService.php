<?php

namespace App\Services;

use App\Models\Compensation;
use App\Models\DecentWorkScore;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\SafetyIncident;
use App\Models\SurveyResponse;
use App\Models\TrainingParticipation;
use App\Models\UserAccount;
use App\Models\WorkloadRisk;
use App\Models\WorkLog;
use App\Models\WorkplaceIssue;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class AnalyticsTrendService
{
    /**
     * Retrieve configurable Decent Work dimension weights (NFR-07).
     *
     * @return array<string, float>
     */
    public function getDecentWorkWeights(): array
    {
        $defaults = [
            'workload' => 1.0,
            'wlb' => 1.0,
            'compensation' => 1.0,
            'safety' => 1.0,
            'voice' => 1.0,
            'competency' => 1.0,
        ];

        $overrides = config('workbalance.decent_work.weights', []);
        $raw = is_array($overrides) ? array_merge($defaults, $overrides) : $defaults;
        $sum = array_sum(array_map(fn ($v) => max(0.0, (float) $v), $raw));

        if ($sum <= 0.0) {
            $sum = 6.0;
            $raw = $defaults;
        }

        $normalized = [];
        foreach ($defaults as $key => $defaultVal) {
            $normalized[$key] = max(0.0, (float) ($raw[$key] ?? $defaultVal)) / $sum;
        }

        return $normalized;
    }

    /**
     * Build multi-period monthly & weekly trends and department comparisons (NFR-02 safe aggregates).
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function getTrends(array $filters, UserAccount $actor): array
    {
        $departmentId = ! empty($filters['department_id']) ? (int) $filters['department_id'] : null;
        $granularity = ($filters['granularity'] ?? 'monthly') === 'weekly' ? 'weekly' : 'monthly';
        $monthsCount = isset($filters['months']) ? max(2, min(12, (int) $filters['months'])) : 6;

        $monthsList = $this->resolveMonthWindow(
            $filters['period_from'] ?? null,
            $filters['period_to'] ?? null,
            $monthsCount
        );

        $allDepartments = Department::query()
            ->withCount(['employees as active_employees_count' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('name')
            ->get();

        $scopedDepartments = $departmentId !== null
            ? $allDepartments->where('id', $departmentId)->values()
            : $allDepartments->values();

        $scopedDeptIds = $scopedDepartments->pluck('id')->all();

        $scopedEmployees = Employee::query()
            ->where('status', 'active')
            ->when($scopedDeptIds !== [], fn ($q) => $q->whereIn('department_id', $scopedDeptIds), fn ($q) => $q->whereRaw('1 = 0'))
            ->get(['id', 'department_id']);

        $scopedEmpIds = $scopedEmployees->pluck('id')->all();
        $empIdsByDept = $scopedEmployees->groupBy('department_id')->map(fn (Collection $rows) => $rows->pluck('id')->all());

        $persistedDwByDeptMonth = DecentWorkScore::query()
            ->whereIn('department_id', $scopedDeptIds ?: [0])
            ->whereIn('period_month', $monthsList)
            ->get()
            ->keyBy(fn (DecentWorkScore $row) => $row->department_id.'|'.$row->period_month);

        $persistedRisks = WorkloadRisk::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->whereIn('period_month', $monthsList)
            ->get();

        $risksByEmpMonth = $persistedRisks->groupBy(fn (WorkloadRisk $r) => $r->employee_id.'|'.$r->period_month);

        $windowStart = Carbon::createFromFormat('Y-m', $monthsList[0])->startOfMonth()->toDateString();
        $windowEnd = Carbon::createFromFormat('Y-m', $monthsList[count($monthsList) - 1])->endOfMonth()->toDateString();

        // Preload operational metrics strictly via aggregates or anonymized counts (NFR-02)
        $workLogs = WorkLog::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->whereDate('work_date', '>=', $windowStart)
            ->whereDate('work_date', '<=', $windowEnd)
            ->get(['employee_id', 'work_date', 'hours_spent']);

        $issues = WorkplaceIssue::query()
            ->whereIn('department_id', $scopedDeptIds ?: [0])
            ->whereDate('created_at', '>=', $windowStart)
            ->whereDate('created_at', '<=', $windowEnd)
            ->get(['department_id', 'status', 'created_at']);

        $incidents = SafetyIncident::query()
            ->whereIn('department_id', $scopedDeptIds ?: [0])
            ->whereDate('incident_date', '>=', $windowStart)
            ->whereDate('incident_date', '<=', $windowEnd)
            ->get(['department_id', 'severity', 'status', 'incident_date']);

        // NFR-02 strict survey privacy: only join employee department_id & work_surveys period_month for AVG/COUNT
        $surveyStatsByDeptMonth = SurveyResponse::query()
            ->join('work_surveys', 'survey_responses.work_survey_id', '=', 'work_surveys.id')
            ->join('employees', 'survey_responses.employee_id', '=', 'employees.id')
            ->whereIn('employees.department_id', $scopedDeptIds ?: [0])
            ->whereIn('work_surveys.period_month', $monthsList)
            ->groupBy('employees.department_id', 'work_surveys.period_month')
            ->selectRaw('employees.department_id as department_id, work_surveys.period_month as period_month, AVG(survey_responses.work_life_balance_score) as avg_wlb, COUNT(survey_responses.id) as responses_count')
            ->get()
            ->keyBy(fn ($row) => $row->department_id.'|'.$row->period_month);

        $compensationsByMonth = Compensation::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->whereIn('period_month', $monthsList)
            ->where('is_complete', true)
            ->get(['employee_id', 'period_month']);

        $completedTrainingsEmpIds = TrainingParticipation::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->whereIn('status', ['enrolled', 'completed'])
            ->distinct('employee_id')
            ->pluck('employee_id')
            ->all();

        $competencyRows = EmployeeCompetency::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->get(['employee_id', 'current_level', 'target_level']);

        $weights = $this->getDecentWorkWeights();

        $deptMonthMatrix = [];
        $monthlyTrends = [];

        foreach ($monthsList as $month) {
            $deptSnapshots = [];
            $monthRiskEmployeeRows = collect();

            foreach ($scopedDepartments as $dept) {
                $deptEmpIds = $empIdsByDept->get($dept->id, []);
                $deptEmpCount = count($deptEmpIds);
                $dwRecord = $persistedDwByDeptMonth->get($dept->id.'|'.$month);

                // Collect latest WorkloadRisk per employee for this department & month
                $deptMonthRiskRows = collect();
                foreach ($deptEmpIds as $empId) {
                    $rows = $risksByEmpMonth->get($empId.'|'.$month);
                    if ($rows && $rows->isNotEmpty()) {
                        $latestRow = $rows->sortByDesc('period_week')->first();
                        $deptMonthRiskRows->push($latestRow);
                        $monthRiskEmployeeRows->push($latestRow);
                    }
                }

                $deptIssuesMonth = $issues->filter(
                    fn (WorkplaceIssue $i) => $i->department_id === $dept->id
                        && $i->created_at?->format('Y-m') === $month
                );
                $deptIncidentsMonth = $incidents->filter(
                    fn (SafetyIncident $s) => $s->department_id === $dept->id
                        && $s->incident_date?->format('Y-m') === $month
                );
                $surveyAgg = $surveyStatsByDeptMonth->get($dept->id.'|'.$month);
                $surveyRespCount = (int) ($surveyAgg->responses_count ?? 0);

                if ($dwRecord) {
                    $dims = [
                        'dim_workload_score' => round((float) $dwRecord->dim_workload_score, 1),
                        'dim_wlb_score' => round((float) $dwRecord->dim_wlb_score, 1),
                        'dim_compensation_score' => round((float) $dwRecord->dim_compensation_score, 1),
                        'dim_safety_score' => round((float) $dwRecord->dim_safety_score, 1),
                        'dim_voice_score' => round((float) $dwRecord->dim_voice_score, 1),
                        'dim_competency_score' => round((float) $dwRecord->dim_competency_score, 1),
                    ];
                    $finalDwScore = round((float) $dwRecord->final_score, 1);
                    $statusCat = (string) $dwRecord->status_category;
                } else {
                    $hasAnySignal = $deptMonthRiskRows->isNotEmpty()
                        || $deptIssuesMonth->isNotEmpty()
                        || $deptIncidentsMonth->isNotEmpty()
                        || $surveyRespCount > 0;

                    if (! $hasAnySignal) {
                        $dims = [
                            'dim_workload_score' => 0.0,
                            'dim_wlb_score' => 0.0,
                            'dim_compensation_score' => 0.0,
                            'dim_safety_score' => 0.0,
                            'dim_voice_score' => 0.0,
                            'dim_competency_score' => 0.0,
                        ];
                        $finalDwScore = 0.0;
                        $statusCat = 'action_priority';
                    } else {
                        $avgRiskForDim = $deptMonthRiskRows->isNotEmpty()
                            ? (float) $deptMonthRiskRows->avg('final_score')
                            : 0.0;
                        $dimWorkload = round(max(0.0, 100.0 - $avgRiskForDim), 1);

                        $dimWlb = $surveyRespCount > 0
                            ? round(max(0.0, min(100.0, (((float) $surveyAgg->avg_wlb - 1.0) / 4.0) * 100.0)), 1)
                            : 0.0;

                        $compCount = $compensationsByMonth
                            ->where('period_month', $month)
                            ->whereIn('employee_id', $deptEmpIds)
                            ->unique('employee_id')
                            ->count();
                        $dimComp = $deptEmpCount > 0 ? round(($compCount / $deptEmpCount) * 100.0, 1) : 0.0;

                        $sevCount = $deptIncidentsMonth->where('severity', 'severe')->count();
                        $incTotal = $deptIncidentsMonth->count();
                        $incRes = $deptIncidentsMonth->where('status', 'resolved')->count();
                        $incResRate = $incTotal > 0 ? ($incRes / $incTotal) * 100.0 : 100.0;
                        $dimSafety = round((max(0.0, 100.0 - (50.0 * $sevCount)) + $incResRate) / 2.0, 1);

                        $issTotal = $deptIssuesMonth->count();
                        $issResRate = $issTotal > 0 ? ($deptIssuesMonth->where('status', 'resolved')->count() / $issTotal) * 100.0 : 100.0;
                        $partRate = $deptEmpCount > 0 ? min(100.0, ($surveyRespCount / $deptEmpCount) * 100.0) : 0.0;
                        $dimVoice = round(($issResRate + $partRate) / 2.0, 1);

                        $trainedInDept = count(array_intersect($deptEmpIds, $completedTrainingsEmpIds));
                        $trainPct = $deptEmpCount > 0 ? ($trainedInDept / $deptEmpCount) * 100.0 : 0.0;
                        $deptCompRows = $competencyRows->whereIn('employee_id', $deptEmpIds);
                        $compMetPct = $deptCompRows->count() > 0
                            ? ($deptCompRows->filter(fn ($c) => $c->current_level >= $c->target_level)->count() / $deptCompRows->count()) * 100.0
                            : 0.0;
                        $dimCompPct = round(($trainPct + $compMetPct) / 2.0, 1);

                        $dims = [
                            'dim_workload_score' => $dimWorkload,
                            'dim_wlb_score' => $dimWlb,
                            'dim_compensation_score' => $dimComp,
                            'dim_safety_score' => $dimSafety,
                            'dim_voice_score' => $dimVoice,
                            'dim_competency_score' => $dimCompPct,
                        ];

                        $finalDwScore = round(
                            ($dims['dim_workload_score'] * $weights['workload'])
                            + ($dims['dim_wlb_score'] * $weights['wlb'])
                            + ($dims['dim_compensation_score'] * $weights['compensation'])
                            + ($dims['dim_safety_score'] * $weights['safety'])
                            + ($dims['dim_voice_score'] * $weights['voice'])
                            + ($dims['dim_competency_score'] * $weights['competency']),
                            1
                        );
                        $statusCat = $this->resolveStatusCategory($finalDwScore);
                    }
                }

                $avgDeptRisk = $deptMonthRiskRows->isNotEmpty()
                    ? round((float) $deptMonthRiskRows->avg('final_score'), 1)
                    : ($dwRecord ? round(max(0.0, 100.0 - (float) $dwRecord->dim_workload_score), 1) : 0.0);

                $highRiskEmployees = $deptMonthRiskRows->where('risk_category', 'high')->count();
                $overriddenEmployees = $deptMonthRiskRows->where('is_overridden', true)->count();

                $snapshot = array_merge($dims, [
                    'department_id' => $dept->id,
                    'period_month' => $month,
                    'decent_work_score' => $finalDwScore,
                    'status_category' => $statusCat,
                    'avg_workload_risk_score' => $avgDeptRisk,
                    'risk_category' => $this->resolveRiskCategory($avgDeptRisk, $overriddenEmployees > 0),
                    'high_risk_employees_count' => $highRiskEmployees,
                    'overridden_employees_count' => $overriddenEmployees,
                ]);

                $deptSnapshots[] = $snapshot;
                $deptMonthMatrix[$dept->id.'|'.$month] = $snapshot;
            }

            $snapCollection = collect($deptSnapshots);
            $hasAnyDw = $snapCollection->contains(fn (array $s) => $s['decent_work_score'] > 0);
            $avgDw = $snapCollection->isNotEmpty()
                ? round((float) $snapCollection->avg('decent_work_score'), 1)
                : 0.0;

            $avgMonthRisk = $monthRiskEmployeeRows->isNotEmpty()
                ? round((float) $monthRiskEmployeeRows->avg('final_score'), 1)
                : ($snapCollection->isNotEmpty() ? round((float) $snapCollection->avg('avg_workload_risk_score'), 1) : 0.0);

            $monthHighRisk = $monthRiskEmployeeRows->where('risk_category', 'high')->count();
            $monthMediumRisk = $monthRiskEmployeeRows->where('risk_category', 'medium')->count();
            $monthLowRisk = $monthRiskEmployeeRows->where('risk_category', 'low')->count();
            $monthOverridden = $monthRiskEmployeeRows->where('is_overridden', true)->count();

            $monthWorkHours = round((float) $workLogs->filter(
                fn (WorkLog $l) => $l->work_date?->format('Y-m') === $month
            )->sum('hours_spent'), 1);

            $monthIssuesCount = $issues->filter(
                fn (WorkplaceIssue $i) => $i->created_at?->format('Y-m') === $month
            )->count();

            $monthIncidentsCount = $incidents->filter(
                fn (SafetyIncident $s) => $s->incident_date?->format('Y-m') === $month
            )->count();

            $monthSurveyCount = (int) $scopedDepartments->sum(
                fn (Department $d) => (int) ($surveyStatsByDeptMonth->get($d->id.'|'.$month)->responses_count ?? 0)
            );

            $monthlyTrends[] = [
                'period_month' => $month,
                'decent_work_score' => $avgDw,
                'status_category' => $hasAnyDw ? $this->resolveStatusCategory($avgDw) : 'action_priority',
                'avg_workload_risk_score' => $avgMonthRisk,
                'risk_category' => $this->resolveRiskCategory($avgMonthRisk, $monthOverridden > 0),
                'dim_workload_score' => $snapCollection->isNotEmpty() ? round((float) $snapCollection->avg('dim_workload_score'), 1) : 0.0,
                'dim_wlb_score' => $snapCollection->isNotEmpty() ? round((float) $snapCollection->avg('dim_wlb_score'), 1) : 0.0,
                'dim_compensation_score' => $snapCollection->isNotEmpty() ? round((float) $snapCollection->avg('dim_compensation_score'), 1) : 0.0,
                'dim_safety_score' => $snapCollection->isNotEmpty() ? round((float) $snapCollection->avg('dim_safety_score'), 1) : 0.0,
                'dim_voice_score' => $snapCollection->isNotEmpty() ? round((float) $snapCollection->avg('dim_voice_score'), 1) : 0.0,
                'dim_competency_score' => $snapCollection->isNotEmpty() ? round((float) $snapCollection->avg('dim_competency_score'), 1) : 0.0,
                'high_risk_count' => $monthHighRisk,
                'medium_risk_count' => $monthMediumRisk,
                'low_risk_count' => $monthLowRisk,
                'overridden_count' => $monthOverridden,
                'assessed_employees_count' => $monthRiskEmployeeRows->count(),
                'total_work_hours' => $monthWorkHours,
                'issues_count' => $monthIssuesCount,
                'safety_incidents_count' => $monthIncidentsCount,
                'survey_responses_count' => $monthSurveyCount,
            ];
        }

        // Build chronological weekly series from persisted WorkloadRisk snapshots in window
        $weeklyTrends = $persistedRisks
            ->groupBy('period_week')
            ->sortKeys()
            ->map(function (Collection $rows, string $periodWeek) {
                $avgRisk = round((float) $rows->avg('final_score'), 1);
                $overriddenCount = $rows->where('is_overridden', true)->count();

                return [
                    'period_week' => $periodWeek,
                    'period_month' => (string) $rows->first()->period_month,
                    'avg_workload_risk_score' => $avgRisk,
                    'risk_category' => $this->resolveRiskCategory($avgRisk, $overriddenCount > 0),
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
            ->values()
            ->all();

        $latestPeriod = $monthsList[count($monthsList) - 1];
        $previousPeriod = $monthsList[count($monthsList) - 2];

        // Department comparison (latest vs previous period)
        $departmentComparison = $scopedDepartments->map(function (Department $dept) use ($deptMonthMatrix, $latestPeriod, $previousPeriod) {
            $latest = $deptMonthMatrix[$dept->id.'|'.$latestPeriod] ?? [];
            $prev = $deptMonthMatrix[$dept->id.'|'.$previousPeriod] ?? [];

            $latestDw = (float) ($latest['decent_work_score'] ?? 0.0);
            $prevDw = (float) ($prev['decent_work_score'] ?? 0.0);
            $dwDelta = round($latestDw - $prevDw, 1);

            $latestRisk = (float) ($latest['avg_workload_risk_score'] ?? 0.0);
            $prevRisk = (float) ($prev['avg_workload_risk_score'] ?? 0.0);
            $riskDelta = round($latestRisk - $prevRisk, 1);

            if ($dwDelta >= 1.5 || ($dwDelta >= 0.0 && $riskDelta <= -2.0)) {
                $direction = 'improving';
            } elseif ($dwDelta <= -1.5 || $riskDelta >= 2.0) {
                $direction = 'declining';
            } else {
                $direction = 'stable';
            }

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
                'trend_direction' => $direction,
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

        $latestTrendPoint = $monthlyTrends[count($monthlyTrends) - 1];
        $prevTrendPoint = $monthlyTrends[count($monthlyTrends) - 2];

        $latestDwTotal = (float) $latestTrendPoint['decent_work_score'];
        $prevDwTotal = (float) $prevTrendPoint['decent_work_score'];
        $latestRiskTotal = (float) $latestTrendPoint['avg_workload_risk_score'];
        $prevRiskTotal = (float) $prevTrendPoint['avg_workload_risk_score'];

        $compCollection = collect($departmentComparison);

        return [
            'filters' => [
                'department_id' => $departmentId,
                'period_from' => $monthsList[0],
                'period_to' => $latestPeriod,
                'months' => count($monthsList),
                'granularity' => $granularity,
            ],
            'summary' => [
                'period_from' => $monthsList[0],
                'period_to' => $latestPeriod,
                'months_count' => count($monthsList),
                'granularity' => $granularity,
                'latest_period' => $latestPeriod,
                'previous_period' => $previousPeriod,
                'latest_decent_work_score' => $latestDwTotal,
                'previous_decent_work_score' => $prevDwTotal,
                'decent_work_delta' => round($latestDwTotal - $prevDwTotal, 1),
                'latest_status_category' => $latestTrendPoint['status_category'],
                'latest_workload_risk' => $latestRiskTotal,
                'previous_workload_risk' => $prevRiskTotal,
                'workload_risk_delta' => round($latestRiskTotal - $prevRiskTotal, 1),
                'latest_risk_category' => $latestTrendPoint['risk_category'],
                'total_high_risk_latest' => (int) $latestTrendPoint['high_risk_count'],
                'total_overridden_latest' => (int) $latestTrendPoint['overridden_count'],
                'improving_departments_count' => $compCollection->where('trend_direction', 'improving')->count(),
                'stable_departments_count' => $compCollection->where('trend_direction', 'stable')->count(),
                'declining_departments_count' => $compCollection->where('trend_direction', 'declining')->count(),
            ],
            'monthly_trends' => $monthlyTrends,
            'weekly_trends' => $weeklyTrends,
            'department_comparison' => $departmentComparison,
            'departments' => $allDepartments->map(fn (Department $d) => [
                'id' => $d->id,
                'code' => $d->code,
                'name' => $d->name,
                'active_employees_count' => (int) ($d->active_employees_count ?? 0),
            ])->values()->all(),
        ];
    }

    /**
     * Resolve chronological YYYY-MM list between period_from and period_to or trailing N months.
     *
     * @return list<string>
     */
    private function resolveMonthWindow(?string $periodFrom, ?string $periodTo, int $monthsCount): array
    {
        if (is_string($periodFrom) && $periodFrom !== '' && is_string($periodTo) && $periodTo !== '') {
            $cursor = Carbon::createFromFormat('Y-m', $periodFrom)->startOfMonth();
            $end = Carbon::createFromFormat('Y-m', $periodTo)->startOfMonth();
        } elseif (is_string($periodTo) && $periodTo !== '') {
            $end = Carbon::createFromFormat('Y-m', $periodTo)->startOfMonth();
            $cursor = $end->copy()->subMonths($monthsCount - 1);
        } elseif (is_string($periodFrom) && $periodFrom !== '') {
            $cursor = Carbon::createFromFormat('Y-m', $periodFrom)->startOfMonth();
            $end = $cursor->copy()->addMonths($monthsCount - 1);
        } else {
            $end = now()->startOfMonth();
            $cursor = $end->copy()->subMonths($monthsCount - 1);
        }

        $months = [];
        while ($cursor->lte($end) && count($months) < 12) {
            $months[] = $cursor->format('Y-m');
            $cursor->addMonth();
        }

        if (count($months) < 2) {
            $first = Carbon::createFromFormat('Y-m', $months[0])->startOfMonth();
            array_unshift($months, $first->copy()->subMonth()->format('Y-m'));
        }

        return $months;
    }

    private function resolveStatusCategory(float $score): string
    {
        if ($score >= 75.0) {
            return 'good';
        }

        if ($score >= 50.0) {
            return 'needs_attention';
        }

        return 'action_priority';
    }

    private function resolveRiskCategory(float $score, bool $isOverridden): string
    {
        if ($isOverridden || $score >= 70.0) {
            return 'high';
        }

        if ($score >= 40.0) {
            return 'medium';
        }

        return 'low';
    }
}
