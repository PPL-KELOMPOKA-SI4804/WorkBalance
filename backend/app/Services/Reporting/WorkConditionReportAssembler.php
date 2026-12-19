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
use App\Models\TrainingParticipation;
use App\Models\UserAccount;
use App\Models\WorkloadRisk;
use App\Models\WorkLog;
use App\Models\WorkplaceIssue;
use App\Services\DecentWork\DecentWorkConfigProvider;
use App\Services\DecentWork\DecentWorkDimensionCalculator;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class WorkConditionReportAssembler
{
    public function __construct(
        private readonly DecentWorkConfigProvider $configProvider,
        private readonly DecentWorkDimensionCalculator $dimensionCalculator,
    ) {}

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

        return [
            'meta' => $this->buildMeta($options, $data, $actor),
            'filters' => [
                'period_month' => $options['period_month'],
                'department_id' => $options['department_id'],
                'include_employee_risks' => $options['include_employee_risks'],
                'include_safety_summary' => $options['include_safety_summary'],
                'include_competency_summary' => $options['include_competency_summary'],
            ],
            'executive_summary' => $this->buildExecutiveSummary($data, [
                'departments' => $departmentSummaries,
                'safety' => $safetySummary,
                'competency' => $competencySummary,
            ]),
            'department_summaries' => $departmentSummaries->all(),
            'workload_risk_highlights' => $options['include_employee_risks']
                ? $this->buildWorkloadRiskHighlights($data['scoped_employees'], $data['latest_risk_by_emp'])
                : [],
            'safety_summary' => $options['include_safety_summary'] ? $safetySummary : null,
            'competency_summary' => $options['include_competency_summary'] ? $competencySummary : null,
            'departments' => $data['all_departments']->map(fn (Department $d) => $this->formatDepartmentOption($d))->values()->all(),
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
        $scopedDepartments = $departmentId !== null ? $allDepartments->where('id', $departmentId)->values() : $allDepartments->values();
        $deptIds = $scopedDepartments->pluck('id')->all();

        $scopedEmployees = Employee::query()->where('status', 'active')
            ->when($deptIds !== [], fn ($q) => $q->whereIn('department_id', $deptIds), fn ($q) => $q->whereRaw('1 = 0'))
            ->with(['department:id,code,name', 'position:id,title,level'])->orderBy('full_name')->get();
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
            'survey_stats' => $this->dimensionCalculator->loadSurveyStatsByDepartment($deptFilter, $periodMonth, false),
            'complete_comp_ids' => Compensation::query()->whereIn('employee_id', $empFilter)->where('period_month', $periodMonth)->where('is_complete', true)->distinct('employee_id')->pluck('employee_id')->all(),
            'trained_emp_ids' => TrainingParticipation::query()->whereIn('employee_id', $empFilter)->whereIn('status', ['enrolled', 'completed'])->distinct('employee_id')->pluck('employee_id')->all(),
            'competencies' => EmployeeCompetency::query()->whereIn('employee_id', $empFilter)->get(['employee_id', 'current_level', 'target_level']),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  array<string, float>  $weights
     * @return array<string, mixed>
     */
    private function buildDepartmentRow(Department $dept, array $data, array $weights): array
    {
        $deptId = (int) $dept->getKey();
        $deptEmpIds = $data['employees_by_dept']->get($deptId, collect())->pluck('id')->all();
        $deptRisks = $data['latest_risk_by_emp']->only($deptEmpIds)->values();
        $deptIssues = $data['issues']->where('department_id', $deptId);
        $deptIncidents = $data['incidents']->where('department_id', $deptId);
        $surveyStats = $this->summarizeDepartmentSurvey($data['survey_stats']->get($deptId));
        $persistedDw = $data['persisted_dw_by_dept']->get($deptId);

        $dw = $this->resolveDepartmentDecentWork($persistedDw, [
            'dept_emp_count' => count($deptEmpIds),
            'dept_risks' => $deptRisks,
            'dept_issues' => $deptIssues,
            'dept_incidents' => $deptIncidents,
            'survey_count' => $surveyStats['count'],
            'avg_wlb' => $surveyStats['avg_wlb'],
            'comp_count' => count(array_intersect($deptEmpIds, $data['complete_comp_ids'])),
            'trained_count' => count(array_intersect($deptEmpIds, $data['trained_emp_ids'])),
            'dept_competencies' => $data['competencies']->whereIn('employee_id', $deptEmpIds),
        ], $weights);

        $scores = $dw['scores'];
        $avgDeptRisk = $this->computeAvgDepartmentRisk($deptRisks, $persistedDw !== null, $scores['workload']);
        $overriddenCount = $deptRisks->where('is_overridden', true)->count();

        return array_merge([
            'department_id' => $deptId,
            'code' => (string) $dept->getAttribute('code'),
            'name' => (string) $dept->getAttribute('name'),
            'active_employees_count' => count($deptEmpIds),
            'decent_work_score' => $dw['final_score'],
            'status_category' => $dw['status_category'],
            'dim_workload_score' => $scores['workload'],
            'dim_wlb_score' => $scores['wlb'],
            'dim_compensation_score' => $scores['compensation'],
            'dim_safety_score' => $scores['safety'],
            'dim_voice_score' => $scores['voice'],
            'dim_competency_score' => $scores['competency'],
            'avg_workload_risk' => $avgDeptRisk,
            'risk_category' => $this->configProvider->resolveRiskCategory($avgDeptRisk, $overriddenCount),
            'high_risk_count' => $deptRisks->where('risk_category', 'high')->count(),
            'overridden_count' => $overriddenCount,
        ], $this->buildDepartmentWellbeingCounts($deptIssues, $deptIncidents, $surveyStats));
    }

    /**
     * @return array{count: int, avg_wlb: float}
     */
    private function summarizeDepartmentSurvey(?object $surveyAgg): array
    {
        $count = (int) (data_get($surveyAgg, 'responses_count') ?? 0);
        $avgWlb = $count > 0 ? round((float) (data_get($surveyAgg, 'avg_wlb') ?? 0.0), 2) : 0.0;

        return ['count' => $count, 'avg_wlb' => $avgWlb];
    }

    /**
     * @param  array<string, mixed>  $signals
     * @param  array<string, float>  $weights
     * @return array{scores: array<string, float>, final_score: float, status_category: string}
     */
    private function resolveDepartmentDecentWork(?DecentWorkScore $persistedDw, array $signals, array $weights): array
    {
        if ($persistedDw !== null) {
            return $this->extractPersistedDecentWork($persistedDw);
        }

        return $this->dimensionCalculator->computeFallbackDimensionsFromSignals($signals, $weights);
    }

    /**
     * @param  Collection<int, WorkloadRisk>  $deptRisks
     */
    private function computeAvgDepartmentRisk(Collection $deptRisks, bool $hasPersistedDw, float $workloadScore): float
    {
        if ($deptRisks->isNotEmpty()) {
            return round((float) $deptRisks->avg('final_score'), 1);
        }

        return $hasPersistedDw ? round(max(0.0, 100.0 - $workloadScore), 1) : 0.0;
    }

    /**
     * @param  Collection<int, mixed>  $deptIssues
     * @param  Collection<int, mixed>  $deptIncidents
     * @param  array{count: int, avg_wlb: float}  $surveyStats
     * @return array<string, int|float>
     */
    private function buildDepartmentWellbeingCounts(Collection $deptIssues, Collection $deptIncidents, array $surveyStats): array
    {
        return [
            'issues_open' => $deptIssues->whereIn('status', ['open', 'in_progress'])->count(),
            'issues_resolved' => $deptIssues->where('status', 'resolved')->count(),
            'safety_incidents_count' => $deptIncidents->count(),
            'severe_incidents_count' => $deptIncidents->where('severity', 'severe')->count(),
            'survey_responses_count' => $surveyStats['count'],
            'avg_wlb_score' => $surveyStats['avg_wlb'],
        ];
    }

    /**
     * @return array{scores: array<string, float>, final_score: float, status_category: string}
     */
    private function extractPersistedDecentWork(DecentWorkScore $row): array
    {
        $attrs = $row->only([
            'dim_workload_score',
            'dim_wlb_score',
            'dim_compensation_score',
            'dim_safety_score',
            'dim_voice_score',
            'dim_competency_score',
            'final_score',
            'status_category',
        ]);

        return [
            'scores' => [
                'workload' => $this->roundOne((float) ($attrs['dim_workload_score'] ?? 0)),
                'wlb' => $this->roundOne((float) ($attrs['dim_wlb_score'] ?? 0)),
                'compensation' => $this->roundOne((float) ($attrs['dim_compensation_score'] ?? 0)),
                'safety' => $this->roundOne((float) ($attrs['dim_safety_score'] ?? 0)),
                'voice' => $this->roundOne((float) ($attrs['dim_voice_score'] ?? 0)),
                'competency' => $this->roundOne((float) ($attrs['dim_competency_score'] ?? 0)),
            ],
            'final_score' => $this->roundOne((float) ($attrs['final_score'] ?? 0)),
            'status_category' => (string) ($attrs['status_category'] ?? 'action_priority'),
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
            ->sort(fn (WorkloadRisk $a, WorkloadRisk $b): int => $this->compareWorkloadRisks($a, $b))
            ->map(function (WorkloadRisk $risk) use ($employeesKeyed): array {
                $empId = (int) $risk->getAttribute('employee_id');

                return $this->formatRiskHighlight($risk, $employeesKeyed->get($empId));
            })
            ->values()->all();
    }

    private function compareWorkloadRisks(WorkloadRisk $a, WorkloadRisk $b): int
    {
        $aTuple = $this->riskSortTuple($a);
        $bTuple = $this->riskSortTuple($b);

        return $aTuple <=> $bTuple;
    }

    /**
     * @return array{0: int, 1: float, 2: int}
     */
    private function riskSortTuple(WorkloadRisk $risk): array
    {
        return [
            $risk->getAttribute('is_overridden') ? 0 : 1,
            -((float) $risk->getAttribute('final_score')),
            (int) $risk->getAttribute('employee_id'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function formatRiskHighlight(WorkloadRisk $risk, ?Employee $emp): array
    {
        $identity = $this->extractEmployeeIdentity($emp);
        $attrs = $risk->only(['employee_id', 'period_week', 'final_score', 'risk_category', 'is_overridden']);
        $riskCategory = (string) ($attrs['risk_category'] ?? 'low');
        $isOverridden = (bool) ($attrs['is_overridden'] ?? false);

        return array_merge($identity, [
            'employee_id' => (int) ($attrs['employee_id'] ?? 0),
            'period_week' => $attrs['period_week'] ?? null,
            'final_score' => $this->roundOne((float) ($attrs['final_score'] ?? 0)),
            'risk_category' => $riskCategory,
            'is_overridden' => $isOverridden,
            'recommendation_note' => $this->resolveHighlightRecommendation($riskCategory, $isOverridden),
        ]);
    }

    /**
     * @return array<string, string>
     */
    private function extractEmployeeIdentity(?Employee $emp): array
    {
        return [
            'employee_code' => $this->safeText($emp, 'employee_code'),
            'full_name' => $this->safeText($emp, 'full_name'),
            'department_code' => $this->safeText($emp, 'department.code'),
            'department_name' => $this->safeText($emp, 'department.name'),
            'position_title' => $this->safeText($emp, 'position.title'),
        ];
    }

    private function safeText(?object $model, string $path): string
    {
        $value = $model !== null ? data_get($model, $path) : null;

        return $value !== null && $value !== '' ? (string) $value : '-';
    }

    private function roundOne(float $value): float
    {
        return round($value, 1);
    }

    private function resolveHighlightRecommendation(string $riskCategory, bool $isOverridden): string
    {
        if ($isOverridden) {
            return 'Perlu Redistribusi Tugas (Override PP 35/2021)';
        }

        return match ($riskCategory) {
            'high' => 'Perlu Evaluasi & Penyeimbangan Beban Kerja',
            'medium' => 'Pantau Kapasitas & Prioritas Mingguan',
            default => 'Kondisi Beban Kerja Seimbang',
        };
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
     * @param  array{departments: Collection<int, array<string, mixed>>, safety: array<string, mixed>, competency: array<string, mixed>}  $sections
     * @return array<string, mixed>
     */
    private function buildExecutiveSummary(array $data, array $sections): array
    {
        $deptSummaries = $sections['departments'];
        $safetySummary = $sections['safety'];
        $competencySummary = $sections['competency'];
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
        $scope = $this->resolveScopeSummary($options['department_id'], $data['scoped_departments']);

        return [
            'report_code' => sprintf('WB-RPT-%s-%s', str_replace('-', '', $options['period_month']), strtoupper($scope['code'])),
            'title' => 'Laporan Evaluasi Kondisi Kerja Periodik',
            'period_month' => $options['period_month'],
            'generated_at' => now()->toIso8601String(),
            'generated_by' => $this->formatGeneratedBy($actor),
            'scope_label' => $scope['label'],
            'privacy_notice' => 'Seluruh metrik survei kesejahteraan disajikan secara agregat tingkat departemen sesuai kebijakan privasi NFR-02.',
            'disclaimer' => 'Indikator Workload Risk dan Decent Work Score merupakan instrumen pendukung keputusan (DSS) manajerial yang non-punitif dan bukan penilaian kinerja individu.',
            'notes' => $options['notes'],
        ];
    }

    /**
     * @param  Collection<int, Department>  $scopedDepartments
     * @return array{code: string, label: string}
     */
    private function resolveScopeSummary(?int $departmentId, Collection $scopedDepartments): array
    {
        $targetDept = $departmentId !== null ? $scopedDepartments->first() : null;
        if ($targetDept === null) {
            return ['code' => 'ALL', 'label' => 'Seluruh Departemen'];
        }

        $code = (string) $targetDept->getAttribute('code');
        $name = (string) $targetDept->getAttribute('name');

        return ['code' => $code, 'label' => "{$code} - {$name}"];
    }

    /**
     * @return array{name: mixed, role: mixed, email: mixed}
     */
    private function formatGeneratedBy(UserAccount $actor): array
    {
        $email = $actor->getAttribute('email');

        return [
            'name' => data_get($actor, 'employee.full_name') ?? $email,
            'role' => $actor->getAttribute('role'),
            'email' => $email,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function formatDepartmentOption(Department $dept): array
    {
        return [
            'id' => $dept->id,
            'code' => $dept->code,
            'name' => $dept->name,
            'active_employees_count' => (int) ($dept->active_employees_count ?? 0),
        ];
    }
}
