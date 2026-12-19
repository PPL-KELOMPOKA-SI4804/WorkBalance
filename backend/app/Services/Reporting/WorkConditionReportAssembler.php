<?php

namespace App\Services\Reporting;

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
use App\Services\DecentWork\DecentWorkConfigProvider;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class WorkConditionReportAssembler
{
    public function __construct(private readonly DecentWorkConfigProvider $configProvider) {}

    /**
     * Compile periodic work condition evaluation report scoped by period and department (NFR-02 safe).
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function assemble(array $filters, UserAccount $actor): array
    {
        $options = $this->parseFilters($filters);
        $data = $this->loadScopeData($options['period_month'], $options['department_id']);
        $weights = $this->configProvider->getNormalizedWeights();

        $departmentSummaries = $data['scoped_departments']->map(
            fn (Department $dept) => $this->buildDepartmentRow($dept, $data, $weights)
        )->values();

        $safetySummary = $this->computeSafetySummary($data['incidents']);
        $competencySummary = $this->computeCompetencySummary($data);
        $executiveSummary = $this->buildExecutiveSummary($data, $departmentSummaries, $safetySummary, $competencySummary);

        return [
            'meta' => $this->buildMeta($options, $data, $actor),
            'filters' => [
                'period_month' => $options['period_month'],
                'department_id' => $options['department_id'],
                'include_employee_risks' => $options['include_employee_risks'],
                'include_safety_summary' => $options['include_safety_summary'],
                'include_competency_summary' => $options['include_competency_summary'],
            ],
            'executive_summary' => $executiveSummary,
            'department_summaries' => $departmentSummaries->all(),
            'workload_risk_highlights' => $options['include_employee_risks']
                ? $this->buildWorkloadRiskHighlights($data['scoped_employees'], $data['latest_risk_by_emp'])
                : [],
            'safety_summary' => $options['include_safety_summary'] ? $safetySummary : null,
            'competency_summary' => $options['include_competency_summary'] ? $competencySummary : null,
            'departments' => $data['all_departments']->map(fn (Department $d) => [
                'id' => $d->id,
                'code' => $d->code,
                'name' => $d->name,
                'active_employees_count' => (int) ($d->active_employees_count ?? 0),
            ])->values()->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function parseFilters(array $filters): array
    {
        $notes = isset($filters['notes']) ? trim((string) $filters['notes']) : null;

        return [
            'period_month' => ! empty($filters['period_month']) ? (string) $filters['period_month'] : now()->format('Y-m'),
            'department_id' => ! empty($filters['department_id']) ? (int) $filters['department_id'] : null,
            'include_employee_risks' => array_key_exists('include_employee_risks', $filters) ? (bool) $filters['include_employee_risks'] : true,
            'include_safety_summary' => array_key_exists('include_safety_summary', $filters) ? (bool) $filters['include_safety_summary'] : true,
            'include_competency_summary' => array_key_exists('include_competency_summary', $filters) ? (bool) $filters['include_competency_summary'] : true,
            'notes' => $notes === '' ? null : $notes,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function loadScopeData(string $periodMonth, ?int $departmentId): array
    {
        $monthStart = Carbon::createFromFormat('Y-m', $periodMonth)->startOfMonth()->toDateString();
        $monthEnd = Carbon::createFromFormat('Y-m', $periodMonth)->endOfMonth()->toDateString();

        $allDepartments = Department::query()
            ->withCount(['employees as active_employees_count' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('name')->get();
        $scopedDepartments = $departmentId !== null
            ? $allDepartments->where('id', $departmentId)->values()
            : $allDepartments->values();
        $deptIds = $scopedDepartments->pluck('id')->all();

        $scopedEmployees = Employee::query()
            ->where('status', 'active')
            ->when($deptIds !== [], fn ($q) => $q->whereIn('department_id', $deptIds), fn ($q) => $q->whereRaw('1 = 0'))
            ->with(['department:id,code,name', 'position:id,title,level'])
            ->orderBy('full_name')->get();
        $empIds = $scopedEmployees->pluck('id')->all();
        $empFilter = $empIds ?: [0];
        $deptFilter = $deptIds ?: [0];

        $latestRisks = WorkloadRisk::query()->whereIn('employee_id', $empFilter)->where('period_month', $periodMonth)->get()
            ->groupBy('employee_id')->map(fn (Collection $rows) => $rows->sortByDesc('period_week')->first())->filter();

        return [
            'all_departments' => $allDepartments,
            'scoped_departments' => $scopedDepartments,
            'scoped_employees' => $scopedEmployees,
            'scoped_emp_ids' => $empIds,
            'employees_by_dept' => $scopedEmployees->groupBy('department_id'),
            'persisted_dw_by_dept' => DecentWorkScore::query()->whereIn('department_id', $deptFilter)->where('period_month', $periodMonth)->get()->keyBy('department_id'),
            'latest_risk_by_emp' => $latestRisks,
            'total_work_hours' => round((float) WorkLog::query()->whereIn('employee_id', $empFilter)->whereDate('work_date', '>=', $monthStart)->whereDate('work_date', '<=', $monthEnd)->sum('hours_spent'), 1),
            'total_overtime_hours' => round((float) Overtime::query()->whereIn('employee_id', $empFilter)->where('status', 'approved')->whereDate('overtime_date', '>=', $monthStart)->whereDate('overtime_date', '<=', $monthEnd)->sum('duration_hours'), 1),
            'total_approved_leave_hours' => round((float) LeaveRequest::query()->whereIn('employee_id', $empFilter)->where('status', 'approved')->whereDate('start_date', '<=', $monthEnd)->whereDate('end_date', '>=', $monthStart)->sum('total_hours'), 1),
            'issues' => WorkplaceIssue::query()->whereIn('department_id', $deptFilter)->whereDate('created_at', '>=', $monthStart)->whereDate('created_at', '<=', $monthEnd)->get(['department_id', 'status']),
            'incidents' => SafetyIncident::query()->whereIn('department_id', $deptFilter)->whereDate('incident_date', '>=', $monthStart)->whereDate('incident_date', '<=', $monthEnd)->get(['department_id', 'severity', 'status']),
            'survey_stats' => $this->loadSurveyAggregates($deptFilter, $periodMonth),
            'complete_comp_ids' => Compensation::query()->whereIn('employee_id', $empFilter)->where('period_month', $periodMonth)->where('is_complete', true)->distinct('employee_id')->pluck('employee_id')->all(),
            'trained_emp_ids' => TrainingParticipation::query()->whereIn('employee_id', $empFilter)->whereIn('status', ['enrolled', 'completed'])->distinct('employee_id')->pluck('employee_id')->all(),
            'competencies' => EmployeeCompetency::query()->whereIn('employee_id', $empFilter)->get(['employee_id', 'current_level', 'target_level']),
        ];
    }

    /**
     * NFR-02 strict survey aggregation: AVG & COUNT per department only.
     *
     * @param  array<int, int>  $deptFilter
     * @return Collection<int, object>
     */
    private function loadSurveyAggregates(array $deptFilter, string $periodMonth): Collection
    {
        return SurveyResponse::query()
            ->join('work_surveys', 'survey_responses.work_survey_id', '=', 'work_surveys.id')
            ->join('employees', 'survey_responses.employee_id', '=', 'employees.id')
            ->whereIn('employees.department_id', $deptFilter)
            ->where('work_surveys.period_month', $periodMonth)
            ->groupBy('employees.department_id')
            ->selectRaw('employees.department_id as department_id, AVG(survey_responses.work_life_balance_score) as avg_wlb, AVG(survey_responses.workload_perception_score) as avg_perception, COUNT(survey_responses.id) as responses_count')
            ->get()
            ->keyBy('department_id');
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  array<string, float>  $weights
     * @return array<string, mixed>
     */
    private function buildDepartmentRow(Department $dept, array $data, array $weights): array
    {
        $deptEmpIds = $data['employees_by_dept']->get($dept->id, collect())->pluck('id')->all();
        $deptEmpCount = count($deptEmpIds);
        $deptRisks = $data['latest_risk_by_emp']->only($deptEmpIds)->values();
        $deptIssues = $data['issues']->where('department_id', $dept->id);
        $deptIncidents = $data['incidents']->where('department_id', $dept->id);
        $surveyAgg = $data['survey_stats']->get($dept->id);
        $surveyCount = (int) ($surveyAgg->responses_count ?? 0);
        $persistedDw = $data['persisted_dw_by_dept']->get($dept->id);

        $dw = $persistedDw
            ? $this->extractPersistedDecentWork($persistedDw)
            : $this->computeFallbackDecentWork($deptEmpIds, $deptEmpCount, $deptRisks, $deptIssues, $deptIncidents, $surveyAgg, $data, $weights);

        $avgDeptRisk = $deptRisks->isNotEmpty()
            ? round((float) $deptRisks->avg('final_score'), 1)
            : ($persistedDw ? round(max(0.0, 100.0 - $dw['workload']), 1) : 0.0);
        $overriddenCount = $deptRisks->where('is_overridden', true)->count();

        return [
            'department_id' => $dept->id,
            'code' => $dept->code,
            'name' => $dept->name,
            'active_employees_count' => $deptEmpCount,
            'decent_work_score' => $dw['final'],
            'status_category' => $dw['status'],
            'dim_workload_score' => $dw['workload'],
            'dim_wlb_score' => $dw['wlb'],
            'dim_compensation_score' => $dw['compensation'],
            'dim_safety_score' => $dw['safety'],
            'dim_voice_score' => $dw['voice'],
            'dim_competency_score' => $dw['competency'],
            'avg_workload_risk' => $avgDeptRisk,
            'risk_category' => $this->configProvider->resolveRiskCategory($avgDeptRisk, $overriddenCount),
            'high_risk_count' => $deptRisks->where('risk_category', 'high')->count(),
            'overridden_count' => $overriddenCount,
            'issues_open' => $deptIssues->whereIn('status', ['open', 'in_progress'])->count(),
            'issues_resolved' => $deptIssues->where('status', 'resolved')->count(),
            'safety_incidents_count' => $deptIncidents->count(),
            'severe_incidents_count' => $deptIncidents->where('severity', 'severe')->count(),
            'survey_responses_count' => $surveyCount,
            'avg_wlb_score' => $surveyCount > 0 ? round((float) $surveyAgg->avg_wlb, 2) : 0.0,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function extractPersistedDecentWork(DecentWorkScore $row): array
    {
        return [
            'workload' => round((float) $row->dim_workload_score, 1),
            'wlb' => round((float) $row->dim_wlb_score, 1),
            'compensation' => round((float) $row->dim_compensation_score, 1),
            'safety' => round((float) $row->dim_safety_score, 1),
            'voice' => round((float) $row->dim_voice_score, 1),
            'competency' => round((float) $row->dim_competency_score, 1),
            'final' => round((float) $row->final_score, 1),
            'status' => (string) $row->status_category,
        ];
    }

    /**
     * @param  array<int, int>  $deptEmpIds
     * @param  Collection<int, mixed>  $deptRisks
     * @param  Collection<int, mixed>  $deptIssues
     * @param  Collection<int, mixed>  $deptIncidents
     * @param  array<string, mixed>  $data
     * @param  array<string, float>  $weights
     * @return array<string, mixed>
     */
    private function computeFallbackDecentWork(
        array $deptEmpIds,
        int $deptEmpCount,
        Collection $deptRisks,
        Collection $deptIssues,
        Collection $deptIncidents,
        ?object $surveyAgg,
        array $data,
        array $weights
    ): array {
        $surveyCount = (int) ($surveyAgg->responses_count ?? 0);
        if ($deptRisks->isEmpty() && $deptIssues->isEmpty() && $deptIncidents->isEmpty() && $surveyCount === 0) {
            return ['workload' => 0.0, 'wlb' => 0.0, 'compensation' => 0.0, 'safety' => 0.0, 'voice' => 0.0, 'competency' => 0.0, 'final' => 0.0, 'status' => 'action_priority'];
        }

        $dimWorkload = round(max(0.0, 100.0 - ($deptRisks->isNotEmpty() ? (float) $deptRisks->avg('final_score') : 0.0)), 1);
        $dimWlb = $surveyCount > 0 ? round(max(0.0, min(100.0, (((float) $surveyAgg->avg_wlb - 1.0) / 4.0) * 100.0)), 1) : 0.0;
        $dimComp = $deptEmpCount > 0 ? round((count(array_intersect($deptEmpIds, $data['complete_comp_ids'])) / $deptEmpCount) * 100.0, 1) : 0.0;

        $incTotal = $deptIncidents->count();
        $incResRate = $incTotal > 0 ? ($deptIncidents->where('status', 'resolved')->count() / $incTotal) * 100.0 : 100.0;
        $dimSafety = round((max(0.0, 100.0 - (50.0 * $deptIncidents->where('severity', 'severe')->count())) + $incResRate) / 2.0, 1);

        $issTotal = $deptIssues->count();
        $issResRate = $issTotal > 0 ? ($deptIssues->where('status', 'resolved')->count() / $issTotal) * 100.0 : 100.0;
        $partRate = $deptEmpCount > 0 ? min(100.0, ($surveyCount / $deptEmpCount) * 100.0) : 0.0;
        $dimVoice = round(($issResRate + $partRate) / 2.0, 1);

        $trainPct = $deptEmpCount > 0 ? (count(array_intersect($deptEmpIds, $data['trained_emp_ids'])) / $deptEmpCount) * 100.0 : 0.0;
        $deptComps = $data['competencies']->whereIn('employee_id', $deptEmpIds);
        $compMetPct = $deptComps->count() > 0 ? ($deptComps->filter(fn ($c) => $c->current_level >= $c->target_level)->count() / $deptComps->count()) * 100.0 : 0.0;
        $dimCompetency = round(($trainPct + $compMetPct) / 2.0, 1);

        $final = round(
            ($dimWorkload * $weights['workload']) + ($dimWlb * $weights['wlb']) + ($dimComp * $weights['compensation'])
            + ($dimSafety * $weights['safety']) + ($dimVoice * $weights['voice']) + ($dimCompetency * $weights['competency']),
            1
        );

        return [
            'workload' => $dimWorkload, 'wlb' => $dimWlb, 'compensation' => $dimComp,
            'safety' => $dimSafety, 'voice' => $dimVoice, 'competency' => $dimCompetency,
            'final' => $final, 'status' => $this->configProvider->resolveStatusCategory($final),
        ];
    }

    /**
     * @param  Collection<int, Employee>  $scopedEmployees
     * @param  Collection<int, WorkloadRisk>  $latestRiskByEmp
     * @return array<int, array<string, mixed>>
     */
    private function buildWorkloadRiskHighlights(Collection $scopedEmployees, Collection $latestRiskByEmp): array
    {
        $employeesKeyed = $scopedEmployees->keyBy('id');

        return $latestRiskByEmp
            ->sort(function (WorkloadRisk $a, WorkloadRisk $b): int {
                if ($a->is_overridden !== $b->is_overridden) {
                    return $a->is_overridden ? -1 : 1;
                }

                return (float) $a->final_score !== (float) $b->final_score
                    ? ((float) $b->final_score <=> (float) $a->final_score)
                    : ($a->employee_id <=> $b->employee_id);
            })
            ->map(fn (WorkloadRisk $risk) => $this->formatRiskHighlight($risk, $employeesKeyed->get($risk->employee_id)))
            ->values()->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function formatRiskHighlight(WorkloadRisk $risk, ?Employee $emp): array
    {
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
    }

    /**
     * @param  Collection<int, mixed>  $incidents
     * @return array<string, mixed>
     */
    private function computeSafetySummary(Collection $incidents): array
    {
        $total = $incidents->count();
        $severe = $incidents->where('severity', 'severe')->count();
        $resolved = $incidents->where('status', 'resolved')->count();
        $resolutionRate = $total > 0 ? round(($resolved / $total) * 100.0, 1) : 100.0;
        $penaltyScore = max(0.0, round(100.0 - (50.0 * $severe), 1));

        return [
            'total' => $total,
            'minor_count' => $incidents->where('severity', 'minor')->count(),
            'moderate_count' => $incidents->where('severity', 'moderate')->count(),
            'severe_count' => $severe,
            'reported' => $incidents->where('status', 'reported')->count(),
            'investigating' => $incidents->where('status', 'investigating')->count(),
            'resolved' => $resolved,
            'resolution_rate' => $resolutionRate,
            'severity_penalty_score' => $penaltyScore,
            'safety_score' => round(($penaltyScore + $resolutionRate) / 2.0, 1),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function computeCompetencySummary(array $data): array
    {
        $rows = $data['competencies'];
        $total = $rows->count();
        $met = $rows->filter(fn (EmployeeCompetency $c) => $c->current_level >= $c->target_level)->count();
        $critical = $rows->filter(fn (EmployeeCompetency $c) => ($c->target_level - $c->current_level) >= 2)->count();
        $activeCount = $data['scoped_employees']->count();
        $trainedCount = count(array_intersect($data['scoped_emp_ids'], $data['trained_emp_ids']));

        return [
            'total_assessments' => $total,
            'met_count' => $met,
            'below_target_count' => $total - $met,
            'critical_gap_count' => $critical,
            'target_achievement_rate' => $total > 0 ? round(($met / $total) * 100.0, 1) : 0.0,
            'trained_employees_count' => $trainedCount,
            'training_coverage_rate' => $activeCount > 0 ? round(($trainedCount / $activeCount) * 100.0, 1) : 0.0,
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  Collection<int, array<string, mixed>>  $deptSummaries
     * @param  array<string, mixed>  $safetySummary
     * @param  array<string, mixed>  $competencySummary
     * @return array<string, mixed>
     */
    private function buildExecutiveSummary(array $data, Collection $deptSummaries, array $safetySummary, array $competencySummary): array
    {
        $latestRisks = $data['latest_risk_by_emp'];
        $avgDw = $deptSummaries->isNotEmpty() ? round((float) $deptSummaries->avg('decent_work_score'), 1) : 0.0;
        $hasAnyDw = $deptSummaries->contains(fn (array $d) => $d['decent_work_score'] > 0);
        $avgRisk = $latestRisks->isNotEmpty()
            ? round((float) $latestRisks->avg('final_score'), 1)
            : ($deptSummaries->isNotEmpty() ? round((float) $deptSummaries->avg('avg_workload_risk'), 1) : 0.0);
        $overridden = $latestRisks->where('is_overridden', true)->count();

        $issuesTotal = $data['issues']->count();
        $issuesResolved = $data['issues']->where('status', 'resolved')->count();
        $activeEmpCount = $data['scoped_employees']->count();
        $totalResponses = (int) $deptSummaries->sum('survey_responses_count');
        $wlbSum = $deptSummaries->sum(fn (array $d) => $d['survey_responses_count'] * $d['avg_wlb_score']);

        return [
            'active_employees_count' => $activeEmpCount,
            'departments_count' => $data['scoped_departments']->count(),
            'avg_decent_work_score' => $avgDw,
            'decent_work_status' => $hasAnyDw ? $this->configProvider->resolveStatusCategory($avgDw) : 'action_priority',
            'avg_workload_risk_score' => $avgRisk,
            'workload_risk_category' => $this->configProvider->resolveRiskCategory($avgRisk, $overridden),
            'high_risk_employees_count' => $latestRisks->where('risk_category', 'high')->count(),
            'medium_risk_employees_count' => $latestRisks->where('risk_category', 'medium')->count(),
            'low_risk_employees_count' => $latestRisks->where('risk_category', 'low')->count(),
            'overridden_employees_count' => $overridden,
            'total_work_hours' => $data['total_work_hours'],
            'total_overtime_hours' => $data['total_overtime_hours'],
            'total_approved_leave_hours' => $data['total_approved_leave_hours'],
            'workplace_issues_total' => $issuesTotal,
            'workplace_issues_resolved' => $issuesResolved,
            'workplace_issues_resolution_rate' => $issuesTotal > 0 ? round(($issuesResolved / $issuesTotal) * 100.0, 1) : 100.0,
            'safety_incidents_total' => $safetySummary['total'],
            'safety_incidents_severe' => $safetySummary['severe_count'],
            'safety_incidents_resolved' => $safetySummary['resolved'],
            'safety_score' => $safetySummary['safety_score'],
            'survey_responses_count' => $totalResponses,
            'survey_participation_rate' => $activeEmpCount > 0 ? round(min(100.0, ($totalResponses / $activeEmpCount) * 100.0), 1) : 0.0,
            'avg_work_life_balance_score' => $totalResponses > 0 ? round($wlbSum / $totalResponses, 2) : 0.0,
            'training_coverage_rate' => $competencySummary['training_coverage_rate'],
            'competency_target_achievement_rate' => $competencySummary['target_achievement_rate'],
        ];
    }

    /**
     * @param  array<string, mixed>  $options
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function buildMeta(array $options, array $data, UserAccount $actor): array
    {
        $targetDept = $options['department_id'] !== null ? $data['scoped_departments']->first() : null;
        $scopeCode = $targetDept ? $targetDept->code : 'ALL';
        $scopeLabel = $targetDept ? "{$targetDept->code} - {$targetDept->name}" : 'Seluruh Departemen';

        return [
            'report_code' => sprintf('WB-RPT-%s-%s', str_replace('-', '', $options['period_month']), strtoupper($scopeCode)),
            'title' => 'Laporan Evaluasi Kondisi Kerja Periodik',
            'period_month' => $options['period_month'],
            'generated_at' => now()->toIso8601String(),
            'generated_by' => [
                'name' => $actor->employee?->full_name ?? $actor->email,
                'role' => $actor->role,
                'email' => $actor->email,
            ],
            'scope_label' => $scopeLabel,
            'privacy_notice' => 'Seluruh metrik survei kesejahteraan disajikan secara agregat tingkat departemen sesuai kebijakan privasi NFR-02.',
            'disclaimer' => 'Indikator Workload Risk dan Decent Work Score merupakan instrumen pendukung keputusan (DSS) manajerial yang non-punitif dan bukan penilaian kinerja individu.',
            'notes' => $options['notes'],
        ];
    }
}
