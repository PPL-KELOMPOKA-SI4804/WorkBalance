<?php

namespace App\Services;

use App\Models\Compensation;
use App\Models\DecentWorkScore;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\LeaveRequest;
use App\Models\Overtime;
use App\Models\SafetyIncident;
use App\Models\SurveyResponse;
use App\Models\TrainingParticipation;
use App\Models\UserAccount;
use App\Models\WorkloadRisk;
use App\Models\WorkLog;
use App\Models\WorkplaceIssue;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class ReportGeneratorService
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
     * Compile periodic work condition evaluation report scoped by period and department (NFR-02 safe).
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function generate(array $filters, UserAccount $actor): array
    {
        $periodMonth = ! empty($filters['period_month']) ? (string) $filters['period_month'] : now()->format('Y-m');
        $departmentId = ! empty($filters['department_id']) ? (int) $filters['department_id'] : null;

        $includeEmployeeRisks = array_key_exists('include_employee_risks', $filters)
            ? (bool) $filters['include_employee_risks']
            : true;
        $includeSafetySummary = array_key_exists('include_safety_summary', $filters)
            ? (bool) $filters['include_safety_summary']
            : true;
        $includeCompetencySummary = array_key_exists('include_competency_summary', $filters)
            ? (bool) $filters['include_competency_summary']
            : true;

        $notes = isset($filters['notes']) ? trim((string) $filters['notes']) : null;
        if ($notes === '') {
            $notes = null;
        }

        $monthStart = Carbon::createFromFormat('Y-m', $periodMonth)->startOfMonth()->toDateString();
        $monthEnd = Carbon::createFromFormat('Y-m', $periodMonth)->endOfMonth()->toDateString();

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
            ->when(
                $scopedDeptIds !== [],
                fn ($q) => $q->whereIn('department_id', $scopedDeptIds),
                fn ($q) => $q->whereRaw('1 = 0')
            )
            ->with(['department:id,code,name', 'position:id,title,level'])
            ->orderBy('full_name')
            ->get();

        $scopedEmpIds = $scopedEmployees->pluck('id')->all();
        $employeesByDept = $scopedEmployees->groupBy('department_id');

        $persistedDwByDept = DecentWorkScore::query()
            ->whereIn('department_id', $scopedDeptIds ?: [0])
            ->where('period_month', $periodMonth)
            ->get()
            ->keyBy('department_id');

        $risksInMonth = WorkloadRisk::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->where('period_month', $periodMonth)
            ->get()
            ->groupBy('employee_id');

        $latestRiskByEmp = $risksInMonth
            ->map(fn (Collection $rows) => $rows->sortByDesc('period_week')->first())
            ->filter();

        $totalWorkHours = round((float) WorkLog::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->whereDate('work_date', '>=', $monthStart)
            ->whereDate('work_date', '<=', $monthEnd)
            ->sum('hours_spent'), 1);

        $totalOvertimeHours = round((float) Overtime::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->where('status', 'approved')
            ->whereDate('overtime_date', '>=', $monthStart)
            ->whereDate('overtime_date', '<=', $monthEnd)
            ->sum('duration_hours'), 1);

        $totalApprovedLeaveHours = round((float) LeaveRequest::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->where('status', 'approved')
            ->whereDate('start_date', '<=', $monthEnd)
            ->whereDate('end_date', '>=', $monthStart)
            ->sum('total_hours'), 1);

        $issuesInMonth = WorkplaceIssue::query()
            ->whereIn('department_id', $scopedDeptIds ?: [0])
            ->whereDate('created_at', '>=', $monthStart)
            ->whereDate('created_at', '<=', $monthEnd)
            ->get(['department_id', 'status']);

        $incidentsInMonth = SafetyIncident::query()
            ->whereIn('department_id', $scopedDeptIds ?: [0])
            ->whereDate('incident_date', '>=', $monthStart)
            ->whereDate('incident_date', '<=', $monthEnd)
            ->get(['department_id', 'severity', 'status']);

        // NFR-02 strict survey aggregation: AVG scores & COUNT per department only, zero individual rows/comments
        $surveyStatsByDept = SurveyResponse::query()
            ->join('work_surveys', 'survey_responses.work_survey_id', '=', 'work_surveys.id')
            ->join('employees', 'survey_responses.employee_id', '=', 'employees.id')
            ->whereIn('employees.department_id', $scopedDeptIds ?: [0])
            ->where('work_surveys.period_month', $periodMonth)
            ->groupBy('employees.department_id')
            ->selectRaw(
                'employees.department_id as department_id, '.
                'AVG(survey_responses.work_life_balance_score) as avg_wlb, '.
                'AVG(survey_responses.workload_perception_score) as avg_perception, '.
                'COUNT(survey_responses.id) as responses_count'
            )
            ->get()
            ->keyBy('department_id');

        $completeCompEmpIds = Compensation::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->where('period_month', $periodMonth)
            ->where('is_complete', true)
            ->distinct('employee_id')
            ->pluck('employee_id')
            ->all();

        $trainedEmpIds = TrainingParticipation::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->whereIn('status', ['enrolled', 'completed'])
            ->distinct('employee_id')
            ->pluck('employee_id')
            ->all();

        $competencyRows = EmployeeCompetency::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->get(['employee_id', 'current_level', 'target_level']);

        $weights = $this->getDecentWorkWeights();

        $departmentSummaries = $scopedDepartments->map(function (Department $dept) use (
            $employeesByDept,
            $persistedDwByDept,
            $latestRiskByEmp,
            $issuesInMonth,
            $incidentsInMonth,
            $surveyStatsByDept,
            $completeCompEmpIds,
            $trainedEmpIds,
            $competencyRows,
            $weights
        ) {
            $deptEmployees = $employeesByDept->get($dept->id, collect());
            $deptEmpIds = $deptEmployees->pluck('id')->all();
            $deptEmpCount = count($deptEmpIds);

            $deptRisks = $latestRiskByEmp->only($deptEmpIds)->values();
            $deptIssues = $issuesInMonth->where('department_id', $dept->id);
            $deptIncidents = $incidentsInMonth->where('department_id', $dept->id);
            $surveyAgg = $surveyStatsByDept->get($dept->id);
            $surveyCount = (int) ($surveyAgg->responses_count ?? 0);
            $avgWlbScore = $surveyCount > 0 ? round((float) $surveyAgg->avg_wlb, 2) : 0.0;

            $persistedDw = $persistedDwByDept->get($dept->id);

            if ($persistedDw) {
                $dimWorkload = round((float) $persistedDw->dim_workload_score, 1);
                $dimWlb = round((float) $persistedDw->dim_wlb_score, 1);
                $dimComp = round((float) $persistedDw->dim_compensation_score, 1);
                $dimSafety = round((float) $persistedDw->dim_safety_score, 1);
                $dimVoice = round((float) $persistedDw->dim_voice_score, 1);
                $dimCompetency = round((float) $persistedDw->dim_competency_score, 1);
                $dwScore = round((float) $persistedDw->final_score, 1);
                $dwStatus = (string) $persistedDw->status_category;
            } else {
                $hasActivity = $deptRisks->isNotEmpty()
                    || $deptIssues->isNotEmpty()
                    || $deptIncidents->isNotEmpty()
                    || $surveyCount > 0;

                if (! $hasActivity) {
                    $dimWorkload = 0.0;
                    $dimWlb = 0.0;
                    $dimComp = 0.0;
                    $dimSafety = 0.0;
                    $dimVoice = 0.0;
                    $dimCompetency = 0.0;
                    $dwScore = 0.0;
                    $dwStatus = 'action_priority';
                } else {
                    $avgRiskForDim = $deptRisks->isNotEmpty() ? (float) $deptRisks->avg('final_score') : 0.0;
                    $dimWorkload = round(max(0.0, 100.0 - $avgRiskForDim), 1);
                    $dimWlb = $surveyCount > 0
                        ? round(max(0.0, min(100.0, (((float) $surveyAgg->avg_wlb - 1.0) / 4.0) * 100.0)), 1)
                        : 0.0;
                    $compMatched = count(array_intersect($deptEmpIds, $completeCompEmpIds));
                    $dimComp = $deptEmpCount > 0 ? round(($compMatched / $deptEmpCount) * 100.0, 1) : 0.0;

                    $sevInc = $deptIncidents->where('severity', 'severe')->count();
                    $incTotal = $deptIncidents->count();
                    $incRes = $deptIncidents->where('status', 'resolved')->count();
                    $incResRate = $incTotal > 0 ? ($incRes / $incTotal) * 100.0 : 100.0;
                    $dimSafety = round((max(0.0, 100.0 - (50.0 * $sevInc)) + $incResRate) / 2.0, 1);

                    $issTotal = $deptIssues->count();
                    $issResRate = $issTotal > 0 ? ($deptIssues->where('status', 'resolved')->count() / $issTotal) * 100.0 : 100.0;
                    $partRate = $deptEmpCount > 0 ? min(100.0, ($surveyCount / $deptEmpCount) * 100.0) : 0.0;
                    $dimVoice = round(($issResRate + $partRate) / 2.0, 1);

                    $trainedCount = count(array_intersect($deptEmpIds, $trainedEmpIds));
                    $trainPct = $deptEmpCount > 0 ? ($trainedCount / $deptEmpCount) * 100.0 : 0.0;
                    $deptComps = $competencyRows->whereIn('employee_id', $deptEmpIds);
                    $compMetPct = $deptComps->count() > 0
                        ? ($deptComps->filter(fn ($c) => $c->current_level >= $c->target_level)->count() / $deptComps->count()) * 100.0
                        : 0.0;
                    $dimCompetency = round(($trainPct + $compMetPct) / 2.0, 1);

                    $dwScore = round(
                        ($dimWorkload * $weights['workload'])
                        + ($dimWlb * $weights['wlb'])
                        + ($dimComp * $weights['compensation'])
                        + ($dimSafety * $weights['safety'])
                        + ($dimVoice * $weights['voice'])
                        + ($dimCompetency * $weights['competency']),
                        1
                    );
                    $dwStatus = $this->resolveStatusCategory($dwScore);
                }
            }

            $avgDeptRisk = $deptRisks->isNotEmpty()
                ? round((float) $deptRisks->avg('final_score'), 1)
                : ($persistedDw ? round(max(0.0, 100.0 - $dimWorkload), 1) : 0.0);

            $highRiskCount = $deptRisks->where('risk_category', 'high')->count();
            $overriddenCount = $deptRisks->where('is_overridden', true)->count();

            return [
                'department_id' => $dept->id,
                'code' => $dept->code,
                'name' => $dept->name,
                'active_employees_count' => $deptEmpCount,
                'decent_work_score' => $dwScore,
                'status_category' => $dwStatus,
                'dim_workload_score' => $dimWorkload,
                'dim_wlb_score' => $dimWlb,
                'dim_compensation_score' => $dimComp,
                'dim_safety_score' => $dimSafety,
                'dim_voice_score' => $dimVoice,
                'dim_competency_score' => $dimCompetency,
                'avg_workload_risk' => $avgDeptRisk,
                'risk_category' => $this->resolveRiskCategory($avgDeptRisk, $overriddenCount > 0),
                'high_risk_count' => $highRiskCount,
                'overridden_count' => $overriddenCount,
                'issues_open' => $deptIssues->whereIn('status', ['open', 'in_progress'])->count(),
                'issues_resolved' => $deptIssues->where('status', 'resolved')->count(),
                'safety_incidents_count' => $deptIncidents->count(),
                'severe_incidents_count' => $deptIncidents->where('severity', 'severe')->count(),
                'survey_responses_count' => $surveyCount,
                'avg_wlb_score' => $avgWlbScore,
            ];
        })->values();

        // Optional section 1: Employee Workload Risk Highlights
        $workloadRiskHighlights = [];
        if ($includeEmployeeRisks) {
            $employeesKeyed = $scopedEmployees->keyBy('id');
            $workloadRiskHighlights = $latestRiskByEmp
                ->sort(function (WorkloadRisk $a, WorkloadRisk $b) {
                    if ($a->is_overridden !== $b->is_overridden) {
                        return $a->is_overridden ? -1 : 1;
                    }
                    if ((float) $a->final_score !== (float) $b->final_score) {
                        return (float) $b->final_score <=> (float) $a->final_score;
                    }

                    return $a->employee_id <=> $b->employee_id;
                })
                ->map(function (WorkloadRisk $risk) use ($employeesKeyed) {
                    $emp = $employeesKeyed->get($risk->employee_id);
                    $recommendation = $risk->is_overridden
                        ? 'Perlu Redistribusi Tugas (Override PP 35/2021)'
                        : match ($risk->risk_category) {
                            'high' => 'Perlu Evaluasi & Penyeimbangan Beban Kerja',
                            'medium' => 'Pantau Kapasitas & Prioritas Mingguan',
                            default => 'Kondisi Beban Kerja Seimbang',
                        };

                    return [
                        'employee_id' => $risk->employee_id,
                        'employee_code' => $emp?->employee_code ?? '-',
                        'full_name' => $emp?->full_name ?? '-',
                        'department_code' => $emp?->department?->code ?? '-',
                        'department_name' => $emp?->department?->name ?? '-',
                        'position_title' => $emp?->position?->title ?? '-',
                        'period_week' => $risk->period_week,
                        'final_score' => round((float) $risk->final_score, 1),
                        'risk_category' => $risk->risk_category,
                        'is_overridden' => (bool) $risk->is_overridden,
                        'recommendation_note' => $recommendation,
                    ];
                })
                ->values()
                ->all();
        }

        // Safety KPI calculations (always computed for executive summary, detail object conditional)
        $safetyTotal = $incidentsInMonth->count();
        $safetyMinor = $incidentsInMonth->where('severity', 'minor')->count();
        $safetyModerate = $incidentsInMonth->where('severity', 'moderate')->count();
        $safetySevere = $incidentsInMonth->where('severity', 'severe')->count();
        $safetyReported = $incidentsInMonth->where('status', 'reported')->count();
        $safetyInvestigating = $incidentsInMonth->where('status', 'investigating')->count();
        $safetyResolved = $incidentsInMonth->where('status', 'resolved')->count();
        $safetyResolutionRate = $safetyTotal > 0 ? round(($safetyResolved / $safetyTotal) * 100.0, 1) : 100.0;
        $severityPenaltyScore = max(0.0, round(100.0 - (50.0 * $safetySevere), 1));
        $safetyScore = round(($severityPenaltyScore + $safetyResolutionRate) / 2.0, 1);

        $safetySummary = $includeSafetySummary ? [
            'total' => $safetyTotal,
            'minor_count' => $safetyMinor,
            'moderate_count' => $safetyModerate,
            'severe_count' => $safetySevere,
            'reported' => $safetyReported,
            'investigating' => $safetyInvestigating,
            'resolved' => $safetyResolved,
            'resolution_rate' => $safetyResolutionRate,
            'severity_penalty_score' => $severityPenaltyScore,
            'safety_score' => $safetyScore,
        ] : null;

        // Competency & training KPI calculations
        $compTotal = $competencyRows->count();
        $compMetCount = $competencyRows->filter(fn (EmployeeCompetency $c) => $c->current_level >= $c->target_level)->count();
        $compCriticalCount = $competencyRows->filter(fn (EmployeeCompetency $c) => ($c->target_level - $c->current_level) >= 2)->count();
        $compBelowCount = $compTotal - $compMetCount;
        $compAchievementRate = $compTotal > 0 ? round(($compMetCount / $compTotal) * 100.0, 1) : 0.0;
        $activeEmpCount = $scopedEmployees->count();
        $trainedScopedCount = count(array_intersect($scopedEmpIds, $trainedEmpIds));
        $trainingCoverageRate = $activeEmpCount > 0 ? round(($trainedScopedCount / $activeEmpCount) * 100.0, 1) : 0.0;

        $competencySummary = $includeCompetencySummary ? [
            'total_assessments' => $compTotal,
            'met_count' => $compMetCount,
            'below_target_count' => $compBelowCount,
            'critical_gap_count' => $compCriticalCount,
            'target_achievement_rate' => $compAchievementRate,
            'trained_employees_count' => $trainedScopedCount,
            'training_coverage_rate' => $trainingCoverageRate,
        ] : null;

        // Executive Summary Aggregates
        $avgDwTotal = $departmentSummaries->isNotEmpty()
            ? round((float) $departmentSummaries->avg('decent_work_score'), 1)
            : 0.0;
        $hasAnyDw = $departmentSummaries->contains(fn (array $d) => $d['decent_work_score'] > 0);
        $avgRiskTotal = $latestRiskByEmp->isNotEmpty()
            ? round((float) $latestRiskByEmp->avg('final_score'), 1)
            : ($departmentSummaries->isNotEmpty() ? round((float) $departmentSummaries->avg('avg_workload_risk'), 1) : 0.0);

        $highRiskTotal = $latestRiskByEmp->where('risk_category', 'high')->count();
        $mediumRiskTotal = $latestRiskByEmp->where('risk_category', 'medium')->count();
        $lowRiskTotal = $latestRiskByEmp->where('risk_category', 'low')->count();
        $overriddenTotal = $latestRiskByEmp->where('is_overridden', true)->count();

        $issuesTotal = $issuesInMonth->count();
        $issuesResolvedTotal = $issuesInMonth->where('status', 'resolved')->count();
        $issuesResolutionRate = $issuesTotal > 0 ? round(($issuesResolvedTotal / $issuesTotal) * 100.0, 1) : 100.0;

        $totalSurveyResponses = (int) $departmentSummaries->sum('survey_responses_count');
        $surveyParticipationRate = $activeEmpCount > 0
            ? round(min(100.0, ($totalSurveyResponses / $activeEmpCount) * 100.0), 1)
            : 0.0;

        $weightedWlbNumerator = $departmentSummaries->sum(
            fn (array $d) => $d['survey_responses_count'] * $d['avg_wlb_score']
        );
        $avgWlbTotal = $totalSurveyResponses > 0
            ? round($weightedWlbNumerator / $totalSurveyResponses, 2)
            : 0.0;

        $targetDept = $departmentId !== null ? $scopedDepartments->first() : null;
        $scopeCode = $targetDept ? $targetDept->code : 'ALL';
        $scopeLabel = $targetDept ? "{$targetDept->code} - {$targetDept->name}" : 'Seluruh Departemen';

        return [
            'meta' => [
                'report_code' => sprintf('WB-RPT-%s-%s', str_replace('-', '', $periodMonth), strtoupper($scopeCode)),
                'title' => 'Laporan Evaluasi Kondisi Kerja Periodik',
                'period_month' => $periodMonth,
                'generated_at' => now()->toIso8601String(),
                'generated_by' => [
                    'name' => $actor->employee?->full_name ?? $actor->email,
                    'role' => $actor->role,
                    'email' => $actor->email,
                ],
                'scope_label' => $scopeLabel,
                'privacy_notice' => 'Seluruh metrik survei kesejahteraan disajikan secara agregat tingkat departemen sesuai kebijakan privasi NFR-02.',
                'disclaimer' => 'Indikator Workload Risk dan Decent Work Score merupakan instrumen pendukung keputusan (DSS) manajerial yang non-punitif dan bukan penilaian kinerja individu.',
                'notes' => $notes,
            ],
            'filters' => [
                'period_month' => $periodMonth,
                'department_id' => $departmentId,
                'include_employee_risks' => $includeEmployeeRisks,
                'include_safety_summary' => $includeSafetySummary,
                'include_competency_summary' => $includeCompetencySummary,
            ],
            'executive_summary' => [
                'active_employees_count' => $activeEmpCount,
                'departments_count' => $scopedDepartments->count(),
                'avg_decent_work_score' => $avgDwTotal,
                'decent_work_status' => $hasAnyDw ? $this->resolveStatusCategory($avgDwTotal) : 'action_priority',
                'avg_workload_risk_score' => $avgRiskTotal,
                'workload_risk_category' => $this->resolveRiskCategory($avgRiskTotal, $overriddenTotal > 0),
                'high_risk_employees_count' => $highRiskTotal,
                'medium_risk_employees_count' => $mediumRiskTotal,
                'low_risk_employees_count' => $lowRiskTotal,
                'overridden_employees_count' => $overriddenTotal,
                'total_work_hours' => $totalWorkHours,
                'total_overtime_hours' => $totalOvertimeHours,
                'total_approved_leave_hours' => $totalApprovedLeaveHours,
                'workplace_issues_total' => $issuesTotal,
                'workplace_issues_resolved' => $issuesResolvedTotal,
                'workplace_issues_resolution_rate' => $issuesResolutionRate,
                'safety_incidents_total' => $safetyTotal,
                'safety_incidents_severe' => $safetySevere,
                'safety_incidents_resolved' => $safetyResolved,
                'safety_score' => $safetyScore,
                'survey_responses_count' => $totalSurveyResponses,
                'survey_participation_rate' => $surveyParticipationRate,
                'avg_work_life_balance_score' => $avgWlbTotal,
                'training_coverage_rate' => $trainingCoverageRate,
                'competency_target_achievement_rate' => $compAchievementRate,
            ],
            'department_summaries' => $departmentSummaries->all(),
            'workload_risk_highlights' => $workloadRiskHighlights,
            'safety_summary' => $safetySummary,
            'competency_summary' => $competencySummary,
            'departments' => $allDepartments->map(fn (Department $d) => [
                'id' => $d->id,
                'code' => $d->code,
                'name' => $d->name,
                'active_employees_count' => (int) ($d->active_employees_count ?? 0),
            ])->values()->all(),
        ];
    }

    /**
     * Format report payload into RFC 4180 CSV with UTF-8 BOM and formula neutralization.
     *
     * @param  array<string, mixed>  $report
     */
    public function buildCsv(array $report): string
    {
        $handle = fopen('php://temp', 'r+');
        fwrite($handle, "\xEF\xBB\xBF");

        $meta = $report['meta'] ?? [];
        $exec = $report['executive_summary'] ?? [];

        fputcsv($handle, ['Kode Laporan', $this->sanitizeCsvCell((string) ($meta['report_code'] ?? ''))]);
        fputcsv($handle, ['Judul', $this->sanitizeCsvCell((string) ($meta['title'] ?? ''))]);
        fputcsv($handle, ['Periode', $this->sanitizeCsvCell((string) ($meta['period_month'] ?? ''))]);
        fputcsv($handle, ['Cakupan', $this->sanitizeCsvCell((string) ($meta['scope_label'] ?? ''))]);
        fputcsv($handle, ['Disusun Oleh', $this->sanitizeCsvCell((string) ($meta['generated_by']['name'] ?? ''))]);
        fputcsv($handle, ['Waktu Pembuatan', $this->sanitizeCsvCell((string) ($meta['generated_at'] ?? ''))]);
        if (! empty($meta['notes'])) {
            fputcsv($handle, ['Catatan Eksekutif', $this->sanitizeCsvCell((string) $meta['notes'])]);
        }
        fputcsv($handle, ['Kebijakan Privasi', $this->sanitizeCsvCell((string) ($meta['privacy_notice'] ?? ''))]);
        fputcsv($handle, []);

        fputcsv($handle, ['RINGKASAN EKSEKUTIF']);
        fputcsv($handle, ['Pegawai Aktif', $exec['active_employees_count'] ?? 0]);
        fputcsv($handle, ['Rata-Rata Decent Work Score', $exec['avg_decent_work_score'] ?? 0]);
        fputcsv($handle, ['Rata-Rata Workload Risk', $exec['avg_workload_risk_score'] ?? 0]);
        fputcsv($handle, ['Pegawai Risiko Tinggi', $exec['high_risk_employees_count'] ?? 0]);
        fputcsv($handle, ['Kasus Override PP 35/2021', $exec['overridden_employees_count'] ?? 0]);
        fputcsv($handle, ['Total Jam Kerja (Work Log)', $exec['total_work_hours'] ?? 0]);
        fputcsv($handle, ['Total Lembur Disetujui (Jam)', $exec['total_overtime_hours'] ?? 0]);
        fputcsv($handle, ['Total Cuti Disetujui (Jam)', $exec['total_approved_leave_hours'] ?? 0]);
        fputcsv($handle, ['Skor Keselamatan K3', $exec['safety_score'] ?? 100]);
        fputcsv($handle, ['Tingkat Partisipasi Survei (%)', $exec['survey_participation_rate'] ?? 0]);
        fputcsv($handle, ['Rata-Rata Skor WLB Agregat (1-5)', $exec['avg_work_life_balance_score'] ?? 0]);
        fputcsv($handle, ['Cakupan Pelatihan (%)', $exec['training_coverage_rate'] ?? 0]);
        fputcsv($handle, ['Capaian Target Kompetensi (%)', $exec['competency_target_achievement_rate'] ?? 0]);
        fputcsv($handle, []);

        fputcsv($handle, ['EVALUASI PER DEPARTEMEN (AGREGAT NFR-02)']);
        fputcsv($handle, [
            'Kode',
            'Departemen',
            'Pegawai Aktif',
            'Decent Work Score',
            'Status Kerja Layak',
            'Dim. Beban Kerja',
            'Dim. WLB',
            'Dim. Kompensasi',
            'Dim. K3',
            'Dim. Suara Pekerja',
            'Dim. Kompetensi',
            'Rata-Rata Workload Risk',
            'Risiko Tinggi',
            'Override PP 35',
            'Isu Terbuka',
            'Isu Selesai',
            'Insiden K3',
            'Respons Survei (Agregat)',
            'Rata-Rata WLB (1-5)',
        ]);

        foreach ($report['department_summaries'] ?? [] as $dept) {
            fputcsv($handle, [
                $this->sanitizeCsvCell((string) ($dept['code'] ?? '')),
                $this->sanitizeCsvCell((string) ($dept['name'] ?? '')),
                $dept['active_employees_count'] ?? 0,
                $dept['decent_work_score'] ?? 0,
                $this->sanitizeCsvCell((string) ($dept['status_category'] ?? '')),
                $dept['dim_workload_score'] ?? 0,
                $dept['dim_wlb_score'] ?? 0,
                $dept['dim_compensation_score'] ?? 0,
                $dept['dim_safety_score'] ?? 0,
                $dept['dim_voice_score'] ?? 0,
                $dept['dim_competency_score'] ?? 0,
                $dept['avg_workload_risk'] ?? 0,
                $dept['high_risk_count'] ?? 0,
                $dept['overridden_count'] ?? 0,
                $dept['issues_open'] ?? 0,
                $dept['issues_resolved'] ?? 0,
                $dept['safety_incidents_count'] ?? 0,
                $dept['survey_responses_count'] ?? 0,
                $dept['avg_wlb_score'] ?? 0,
            ]);
        }

        if (! empty($report['workload_risk_highlights'])) {
            fputcsv($handle, []);
            fputcsv($handle, ['SOROTAN RISIKO BEBAN KERJA PEGAWAI']);
            fputcsv($handle, [
                'Kode Pegawai',
                'Nama Pegawai',
                'Departemen',
                'Jabatan',
                'Minggu',
                'Skor Risiko',
                'Kategori',
                'Override PP 35',
                'Arah Tindak Lanjut',
            ]);

            foreach ($report['workload_risk_highlights'] as $row) {
                fputcsv($handle, [
                    $this->sanitizeCsvCell((string) ($row['employee_code'] ?? '')),
                    $this->sanitizeCsvCell((string) ($row['full_name'] ?? '')),
                    $this->sanitizeCsvCell((string) ($row['department_name'] ?? '')),
                    $this->sanitizeCsvCell((string) ($row['position_title'] ?? '')),
                    $this->sanitizeCsvCell((string) ($row['period_week'] ?? '')),
                    $row['final_score'] ?? 0,
                    $this->sanitizeCsvCell((string) ($row['risk_category'] ?? '')),
                    ! empty($row['is_overridden']) ? 'Ya' : 'Tidak',
                    $this->sanitizeCsvCell((string) ($row['recommendation_note'] ?? '')),
                ]);
            }
        }

        rewind($handle);
        $csv = (string) stream_get_contents($handle);
        fclose($handle);

        return $csv;
    }

    /**
     * Build a safe download filename for exported CSV reports.
     *
     * @param  array<string, mixed>  $report
     */
    public function buildFilename(array $report): string
    {
        $period = preg_replace('/[^0-9\-]/', '', (string) ($report['meta']['period_month'] ?? now()->format('Y-m')));
        $deptId = $report['filters']['department_id'] ?? null;
        $scopeSlug = 'all';

        if ($deptId !== null && ! empty($report['department_summaries'][0]['code'])) {
            $scopeSlug = strtolower((string) preg_replace('/[^A-Za-z0-9\-]/', '', (string) $report['department_summaries'][0]['code']));
        }

        return sprintf('workbalance-laporan-kondisi-kerja-%s-%s.csv', $period, $scopeSlug ?: 'all');
    }

    private function sanitizeCsvCell(string $value): string
    {
        if ($value !== '' && in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$value;
        }

        return $value;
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
