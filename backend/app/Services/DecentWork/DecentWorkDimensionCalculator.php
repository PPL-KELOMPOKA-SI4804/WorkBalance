<?php

namespace App\Services\DecentWork;

use App\Models\Compensation;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\SafetyIncident;
use App\Models\SurveyResponse;
use App\Models\TrainingParticipation;
use App\Models\WorkloadRisk;
use App\Models\WorkplaceIssue;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class DecentWorkDimensionCalculator
{
    public function __construct(private readonly DecentWorkConfigProvider $configProvider) {}

    /**
     * NFR-02 strict survey aggregation: AVG & COUNT per department only, zero individual rows/comments.
     *
     * @param  array<int, int>  $deptIds
     * @param  string|array<int, string>  $periodMonths
     * @return Collection<int|string, object>
     */
    public function loadSurveyStatsByDepartment(
        array $deptIds,
        string|array $periodMonths,
        bool $activeEmployeesOnly = true
    ): Collection {
        if ($deptIds === []) {
            return collect();
        }

        $isMultiPeriod = is_array($periodMonths);
        $query = SurveyResponse::query()
            ->join('work_surveys', 'survey_responses.work_survey_id', '=', 'work_surveys.id')
            ->join('employees', 'survey_responses.employee_id', '=', 'employees.id')
            ->whereIn('employees.department_id', $deptIds);

        if ($activeEmployeesOnly) {
            $query->where('employees.status', 'active');
        }

        if ($isMultiPeriod) {
            $query->whereIn('work_surveys.period_month', $periodMonths)
                ->groupBy('employees.department_id', 'work_surveys.period_month')
                ->selectRaw(
                    'employees.department_id as department_id, '.
                    'work_surveys.period_month as period_month, '.
                    'AVG(survey_responses.work_life_balance_score) as avg_wlb, '.
                    'COUNT(survey_responses.id) as responses_count'
                );

            return $query->get()->keyBy(fn ($row) => $row->department_id.'|'.$row->period_month);
        }

        $query->where('work_surveys.period_month', $periodMonths)
            ->groupBy('employees.department_id')
            ->selectRaw(
                'employees.department_id as department_id, '.
                'AVG(survey_responses.work_life_balance_score) as avg_wlb, '.
                'COUNT(survey_responses.id) as responses_count, '.
                'COUNT(DISTINCT survey_responses.employee_id) as distinct_respondents'
            );

        return $query->get()->keyBy('department_id');
    }

    /**
     * Compute 6-dimension scores and aggregated operational metrics for target departments.
     *
     * @param  Collection<int, Department>  $departments
     * @return Collection<int, array<string, mixed>>
     */
    public function computeForDepartments(Collection $departments, string $periodMonth): Collection
    {
        if ($departments->isEmpty()) {
            return collect();
        }

        $config = $this->configProvider->getModelConfig();
        $datasets = $this->loadDepartmentDatasets($departments->pluck('id')->all(), $periodMonth);

        return $departments->map(fn (Department $dept) => $this->scoreDepartment($dept, $datasets, $config));
    }

    /**
     * Compute weighted composite Decent Work Score from a 6-dimension score map.
     *
     * @param  array<string, float>  $scores
     * @param  array<string, float>  $weights
     */
    public function computeWeightedTotal(array $scores, array $weights): float
    {
        $total = 0.0;
        foreach ($scores as $key => $score) {
            $total += $score * ($weights[$key] ?? 0.0);
        }

        return round($this->clamp($total), 2);
    }

    public function clamp(float $value, float $min = 0.0, float $max = 100.0): float
    {
        return max($min, min($max, $value));
    }

    /**
     * @param  array<int, int>  $deptIds
     * @return array<string, mixed>
     */
    private function loadDepartmentDatasets(array $deptIds, string $periodMonth): array
    {
        $monthStart = Carbon::createFromFormat('Y-m', $periodMonth)->startOfMonth()->toDateString();
        $monthEnd = Carbon::createFromFormat('Y-m', $periodMonth)->endOfMonth()->toDateString();

        $activeEmployees = Employee::query()
            ->where('status', 'active')
            ->whereIn('department_id', $deptIds)
            ->get(['id', 'department_id']);

        $activeEmpIds = $activeEmployees->pluck('id')->all();
        $empFilter = $activeEmpIds ?: [0];

        $latestRisks = WorkloadRisk::query()
            ->whereIn('employee_id', $empFilter)
            ->where('period_month', $periodMonth)
            ->get(['employee_id', 'period_week', 'final_score', 'risk_category'])
            ->groupBy('employee_id')
            ->map(fn (Collection $rows) => $rows->sortByDesc('period_week')->first())
            ->filter();

        return [
            'employees_by_dept' => $activeEmployees->groupBy('department_id'),
            'latest_risks' => $latestRisks,
            'survey_stats' => $this->loadSurveyStatsByDepartment($deptIds, $periodMonth),
            'complete_comp_ids' => Compensation::query()
                ->whereIn('employee_id', $empFilter)->where('period_month', $periodMonth)->where('is_complete', true)
                ->distinct('employee_id')->pluck('employee_id')->all(),
            'incidents_by_dept' => SafetyIncident::query()
                ->whereIn('department_id', $deptIds)->whereDate('incident_date', '>=', $monthStart)->whereDate('incident_date', '<=', $monthEnd)
                ->get(['department_id', 'severity', 'status'])->groupBy('department_id'),
            'issues_by_dept' => WorkplaceIssue::query()
                ->whereIn('department_id', $deptIds)->whereDate('created_at', '>=', $monthStart)->whereDate('created_at', '<=', $monthEnd)
                ->get(['department_id', 'status'])->groupBy('department_id'),
            'trained_emp_ids' => TrainingParticipation::query()
                ->whereIn('employee_id', $empFilter)->whereIn('status', ['enrolled', 'completed'])
                ->distinct('employee_id')->pluck('employee_id')->all(),
            'competencies_by_emp' => EmployeeCompetency::query()
                ->whereIn('employee_id', $empFilter)->get(['employee_id', 'current_level', 'target_level'])->groupBy('employee_id'),
        ];
    }

    /**
     * @param  array<string, mixed>  $datasets
     * @param  array<string, mixed>  $config
     * @return array<string, mixed>
     */
    private function scoreDepartment(Department $dept, array $datasets, array $config): array
    {
        $deptEmpIds = $datasets['employees_by_dept']->get($dept->id, collect())->pluck('id')->all();
        $deptEmpCount = count($deptEmpIds);
        if ($deptEmpCount === 0) {
            return $this->emptyDepartmentResult($dept->id);
        }

        $workload = $this->scoreWorkload($datasets['latest_risks']->only($deptEmpIds)->values());
        $wlb = $this->scoreWlb($datasets['survey_stats']->get($dept->id));
        $comp = $this->scoreCompensation($deptEmpIds, $deptEmpCount, $datasets['complete_comp_ids']);
        $safety = $this->scoreSafety($datasets['incidents_by_dept']->get($dept->id, collect()), (float) $config['safety_severe_penalty']);
        $voice = $this->scoreVoice($datasets['issues_by_dept']->get($dept->id, collect()), $wlb['distinct_respondents'], $deptEmpCount);
        $competency = $this->scoreCompetency($deptEmpIds, $deptEmpCount, $datasets['trained_emp_ids'], $datasets['competencies_by_emp']);

        $scores = [
            'workload' => $workload['score'],
            'wlb' => $wlb['score'],
            'compensation' => $comp['score'],
            'safety' => $safety['score'],
            'voice' => $voice['score'],
            'competency' => $competency['score'],
        ];
        $finalScore = $this->computeWeightedTotal($scores, $config['normalized_weights']);

        return [
            'department_id' => $dept->id,
            'scores' => $scores,
            'final_score' => $finalScore,
            'status_category' => $this->configProvider->resolveStatusCategory($finalScore, $config['thresholds']),
            'metrics' => $this->mergeDepartmentMetrics($deptEmpCount, $workload, $wlb, $comp, $safety, $voice, $competency),
        ];
    }

    /**
     * @param  Collection<int, mixed>  $deptRisks
     * @return array{score: float, count: int, avg_risk: float, high_count: int}
     */
    private function scoreWorkload(Collection $deptRisks): array
    {
        $count = $deptRisks->count();
        $avgRisk = $count > 0 ? round((float) $deptRisks->avg('final_score'), 2) : 0.0;

        return [
            'score' => round($this->clamp(100.0 - $avgRisk), 2),
            'count' => $count,
            'avg_risk' => $avgRisk,
            'high_count' => $deptRisks->where('risk_category', 'high')->count(),
        ];
    }

    /**
     * @return array{score: float, responses_count: int, distinct_respondents: int, avg_wlb: float}
     */
    private function scoreWlb(?object $surveyAgg): array
    {
        $responsesCount = (int) ($surveyAgg->responses_count ?? 0);
        $distinct = (int) ($surveyAgg->distinct_respondents ?? 0);
        $avgWlb = $responsesCount > 0 ? round((float) $surveyAgg->avg_wlb, 2) : 0.0;
        $score = $responsesCount > 0 ? round($this->clamp((((float) $surveyAgg->avg_wlb - 1.0) / 4.0) * 100.0), 2) : 0.0;

        return [
            'score' => $score,
            'responses_count' => $responsesCount,
            'distinct_respondents' => $distinct,
            'avg_wlb' => $avgWlb,
        ];
    }

    /**
     * @param  array<int, int>  $deptEmpIds
     * @param  array<int, int>  $completeCompIds
     * @return array{score: float, complete_count: int, rate: float}
     */
    private function scoreCompensation(array $deptEmpIds, int $deptEmpCount, array $completeCompIds): array
    {
        $completeCount = count(array_intersect($deptEmpIds, $completeCompIds));
        $rate = round(($completeCount / $deptEmpCount) * 100.0, 2);

        return ['score' => round($this->clamp($rate), 2), 'complete_count' => $completeCount, 'rate' => $rate];
    }

    /**
     * @param  Collection<int, mixed>  $incidents
     * @return array{score: float, count: int, severe_count: int, resolved_count: int, resolution_rate: float}
     */
    private function scoreSafety(Collection $incidents, float $severePenalty): array
    {
        $count = $incidents->count();
        $severeCount = $incidents->where('severity', 'severe')->count();
        $resolvedCount = $incidents->where('status', 'resolved')->count();
        $severityScore = max(0.0, 100.0 - ($severePenalty * $severeCount));
        $resolutionRate = $count > 0 ? round(($resolvedCount / $count) * 100.0, 2) : 100.0;

        return [
            'score' => round($this->clamp(($severityScore + $resolutionRate) / 2.0), 2),
            'count' => $count,
            'severe_count' => $severeCount,
            'resolved_count' => $resolvedCount,
            'resolution_rate' => $resolutionRate,
        ];
    }

    /**
     * @param  Collection<int, mixed>  $issues
     * @return array{score: float, count: int, resolved_count: int, resolution_rate: float, participation_rate: float}
     */
    private function scoreVoice(Collection $issues, int $distinctRespondents, int $deptEmpCount): array
    {
        $count = $issues->count();
        $resolvedCount = $issues->where('status', 'resolved')->count();
        $resolutionRate = $count > 0 ? round(($resolvedCount / $count) * 100.0, 2) : 100.0;
        $participationRate = round(min(100.0, ($distinctRespondents / $deptEmpCount) * 100.0), 2);

        return [
            'score' => round($this->clamp(($resolutionRate + $participationRate) / 2.0), 2),
            'count' => $count,
            'resolved_count' => $resolvedCount,
            'resolution_rate' => $resolutionRate,
            'participation_rate' => $participationRate,
        ];
    }

    /**
     * @param  array<int, int>  $deptEmpIds
     * @param  array<int, int>  $trainedEmpIds
     * @param  Collection<int, Collection<int, EmployeeCompetency>>  $competenciesByEmp
     * @return array{score: float, trained_count: int, training_rate: float, total: int, met: int, met_rate: float}
     */
    private function scoreCompetency(array $deptEmpIds, int $deptEmpCount, array $trainedEmpIds, Collection $competenciesByEmp): array
    {
        $trainedCount = count(array_intersect($deptEmpIds, $trainedEmpIds));
        $trainingRate = round(($trainedCount / $deptEmpCount) * 100.0, 2);

        $rows = collect($deptEmpIds)->flatMap(fn (int $id) => $competenciesByEmp->get($id, collect()));
        $total = $rows->count();
        $met = $rows->filter(fn (EmployeeCompetency $r) => (int) $r->current_level >= (int) $r->target_level)->count();
        $metRate = $total > 0 ? round(($met / $total) * 100.0, 2) : 0.0;

        return [
            'score' => round($this->clamp(($trainingRate + $metRate) / 2.0), 2),
            'trained_count' => $trainedCount,
            'training_rate' => $trainingRate,
            'total' => $total,
            'met' => $met,
            'met_rate' => $metRate,
        ];
    }

    /**
     * @param  array<string, mixed>  $workload
     * @param  array<string, mixed>  $wlb
     * @param  array<string, mixed>  $comp
     * @param  array<string, mixed>  $safety
     * @param  array<string, mixed>  $voice
     * @param  array<string, mixed>  $competency
     * @return array<string, mixed>
     */
    private function mergeDepartmentMetrics(
        int $deptEmpCount,
        array $workload,
        array $wlb,
        array $comp,
        array $safety,
        array $voice,
        array $competency
    ): array {
        return [
            'active_employees_count' => $deptEmpCount,
            'workload_risk_records_count' => $workload['count'],
            'avg_workload_risk_score' => $workload['avg_risk'],
            'high_risk_employees_count' => $workload['high_count'],
            'survey_responses_count' => $wlb['responses_count'],
            'survey_participation_rate' => $voice['participation_rate'],
            'avg_wlb_survey_score' => $wlb['avg_wlb'],
            'compensation_complete_count' => $comp['complete_count'],
            'compensation_completeness_rate' => $comp['rate'],
            'safety_incidents_count' => $safety['count'],
            'safety_severe_incidents_count' => $safety['severe_count'],
            'safety_resolved_incidents_count' => $safety['resolved_count'],
            'safety_resolution_rate' => $safety['resolution_rate'],
            'workplace_issues_count' => $voice['count'],
            'workplace_issues_resolved_count' => $voice['resolved_count'],
            'workplace_issues_resolution_rate' => $voice['resolution_rate'],
            'trained_employees_count' => $competency['trained_count'],
            'training_participation_rate' => $competency['training_rate'],
            'competencies_total_count' => $competency['total'],
            'competencies_met_count' => $competency['met'],
            'competency_met_rate' => $competency['met_rate'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function emptyDepartmentResult(int $departmentId): array
    {
        return [
            'department_id' => $departmentId,
            'scores' => ['workload' => 0.0, 'wlb' => 0.0, 'compensation' => 0.0, 'safety' => 0.0, 'voice' => 0.0, 'competency' => 0.0],
            'final_score' => 0.0,
            'status_category' => 'action_priority',
            'metrics' => [
                'active_employees_count' => 0, 'workload_risk_records_count' => 0, 'avg_workload_risk_score' => 0.0,
                'high_risk_employees_count' => 0, 'survey_responses_count' => 0, 'survey_participation_rate' => 0.0,
                'avg_wlb_survey_score' => 0.0, 'compensation_complete_count' => 0, 'compensation_completeness_rate' => 0.0,
                'safety_incidents_count' => 0, 'safety_severe_incidents_count' => 0, 'safety_resolved_incidents_count' => 0,
                'safety_resolution_rate' => 0.0, 'workplace_issues_count' => 0, 'workplace_issues_resolved_count' => 0,
                'workplace_issues_resolution_rate' => 0.0, 'trained_employees_count' => 0, 'training_participation_rate' => 0.0,
                'competencies_total_count' => 0, 'competencies_met_count' => 0, 'competency_met_rate' => 0.0,
            ],
        ];
    }
}
