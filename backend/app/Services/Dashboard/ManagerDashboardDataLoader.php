<?php

namespace App\Services\Dashboard;

use App\Models\Compensation;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\LeaveRequest;
use App\Models\Overtime;
use App\Models\SafetyIncident;
use App\Models\SurveyResponse;
use App\Models\TaskAssignment;
use App\Models\TrainingParticipation;
use App\Models\WorkLog;
use App\Models\WorkplaceIssue;
use App\Models\WorkSurvey;
use App\Services\Workload\WorkloadPeriodContext;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class ManagerDashboardDataLoader
{
    public function resolvePeriodMonth(?string $requestedMonth): string
    {
        if ($requestedMonth !== null && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', trim($requestedMonth))) {
            return trim($requestedMonth);
        }

        $activeSurveyMonth = WorkSurvey::query()
            ->where('is_active', true)
            ->orderByDesc('period_month')
            ->value('period_month');

        return $activeSurveyMonth ? (string) $activeSurveyMonth : now()->format('Y-m');
    }

    /**
     * @return array{0: string, 1: Carbon, 2: Carbon}
     */
    public function resolveWeekWindow(?string $requestedWeek, string $periodMonth): array
    {
        if ($requestedWeek !== null && preg_match('/^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/', trim($requestedWeek), $matches)) {
            $start = Carbon::now()->setISODate((int) $matches[1], (int) $matches[2])->startOfWeek();

            return [$start->format('o-\WW'), $start, $start->copy()->endOfWeek()];
        }

        $start = $periodMonth === now()->format('Y-m')
            ? now()->startOfWeek()
            : Carbon::createFromFormat('!Y-m', $periodMonth)->endOfMonth()->startOfWeek();

        return [$start->format('o-\WW'), $start, $start->copy()->endOfWeek()];
    }

    /**
     * Load departments, active employees, operational logs, issues, and survey metadata in batch.
     *
     * @return array<string, mixed>
     */
    public function loadSummaryDatasets(?int $departmentId, WorkloadPeriodContext $context): array
    {
        $allDepartments = Department::query()
            ->withCount(['employees as active_employees_count' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('name')
            ->get();

        $scopedEmployees = Employee::query()
            ->where('status', 'active')
            ->with(['department', 'position', 'employmentType'])
            ->when($departmentId !== null, fn ($q) => $q->where('department_id', $departmentId))
            ->orderBy('full_name')
            ->get();

        $scopedEmployeeIds = $scopedEmployees->pluck('id')->all();
        $workloadSets = $this->loadWeeklyWorkloadDatasets($scopedEmployeeIds, $context);

        $allScopedIssues = WorkplaceIssue::query()
            ->with(['reporter.position', 'department'])
            ->when($departmentId !== null, fn ($q) => $q->where('department_id', $departmentId))
            ->orderByRaw("CASE status WHEN 'open' THEN 1 WHEN 'in_progress' THEN 2 ELSE 3 END")
            ->orderByDesc('created_at')
            ->get();

        $targetSurvey = WorkSurvey::query()
            ->where('period_month', $context->periodMonth)
            ->orderByDesc('is_active')
            ->orderByDesc('id')
            ->first();

        return [
            'all_departments' => $allDepartments,
            'scoped_employees' => $scopedEmployees,
            'scoped_employee_ids' => $scopedEmployeeIds,
            'workload' => $workloadSets,
            'scoped_issues' => $allScopedIssues,
            'target_survey' => $targetSurvey,
        ];
    }

    /**
     * Load weekly workload inputs for a set of employee IDs.
     *
     * @param  array<int, int>  $employeeIds
     * @return array<string, Collection<int, Collection<int, mixed>>>
     */
    public function loadWeeklyWorkloadDatasets(array $employeeIds, WorkloadPeriodContext $context): array
    {
        if ($employeeIds === []) {
            return [
                'logs' => collect(),
                'overtimes' => collect(),
                'leaves' => collect(),
                'assignments' => collect(),
            ];
        }

        $start = $context->weekStart->toDateString();
        $end = $context->weekEnd->toDateString();

        return [
            'logs' => WorkLog::query()
                ->whereIn('employee_id', $employeeIds)
                ->whereDate('work_date', '>=', $start)->whereDate('work_date', '<=', $end)
                ->get()->groupBy('employee_id'),
            'overtimes' => Overtime::query()
                ->whereIn('employee_id', $employeeIds)->where('status', 'approved')
                ->whereDate('overtime_date', '>=', $start)->whereDate('overtime_date', '<=', $end)
                ->get()->groupBy('employee_id'),
            'leaves' => LeaveRequest::query()
                ->whereIn('employee_id', $employeeIds)->where('status', 'approved')
                ->whereDate('start_date', '<=', $end)->whereDate('end_date', '>=', $start)
                ->get()->groupBy('employee_id'),
            'assignments' => TaskAssignment::query()
                ->whereIn('employee_id', $employeeIds)
                ->whereIn('status', ['assigned', 'in_progress'])
                ->with('task:id,title,estimated_hours,priority,status')
                ->get()->groupBy('employee_id'),
        ];
    }

    /**
     * NFR-02 strict survey aggregation (no individual employee IDs or comments returned).
     *
     * @param  array<int, int>  $scopedEmployeeIds
     * @return array<string, mixed>
     */
    public function computeSurveyAggregate(
        ?WorkSurvey $targetSurvey,
        string $periodMonth,
        array $scopedEmployeeIds
    ): array {
        $activeCount = count($scopedEmployeeIds);
        $surveyIds = WorkSurvey::query()->where('period_month', $periodMonth)->pluck('id')->all();

        if ($surveyIds === [] || $scopedEmployeeIds === []) {
            return [
                'survey_id' => $targetSurvey?->id,
                'survey_title' => $targetSurvey?->title,
                'period_month' => $periodMonth,
                'respondents_count' => 0,
                'active_employees_count' => $activeCount,
                'participation_rate' => 0.0,
                'avg_wlb_score' => null,
                'avg_workload_perception_score' => null,
                'converted_wlb_dimension_score' => 0.0,
            ];
        }

        $stats = SurveyResponse::query()
            ->whereIn('work_survey_id', $surveyIds)
            ->whereIn('employee_id', $scopedEmployeeIds)
            ->selectRaw('COUNT(DISTINCT employee_id) as respondents_count, AVG(work_life_balance_score) as avg_wlb, AVG(workload_perception_score) as avg_workload')
            ->first();

        $respondents = (int) ($stats->respondents_count ?? 0);
        $avgWlb = $respondents > 0 ? round((float) $stats->avg_wlb, 2) : null;
        $avgWorkload = $respondents > 0 ? round((float) $stats->avg_workload, 2) : null;

        return [
            'survey_id' => $targetSurvey?->id,
            'survey_title' => $targetSurvey?->title,
            'period_month' => $periodMonth,
            'respondents_count' => $respondents,
            'active_employees_count' => $activeCount,
            'participation_rate' => $activeCount > 0 ? round(min(100.0, ($respondents / $activeCount) * 100.0), 1) : 0.0,
            'avg_wlb_score' => $avgWlb,
            'avg_workload_perception_score' => $avgWorkload,
            'converted_wlb_dimension_score' => $avgWlb !== null ? round((($avgWlb - 1.0) / 4.0) * 100.0, 2) : 0.0,
        ];
    }

    /**
     * Load operational records needed to score the 6 Decent Work dimensions for a scope.
     *
     * @param  array<int, int>  $employeeIds
     * @return array<string, mixed>
     */
    public function loadDecentWorkInputs(array $employeeIds, string $periodMonth, ?int $departmentId): array
    {
        $empCount = count($employeeIds);
        $compCompleteCount = $empCount > 0
            ? Compensation::query()->where('period_month', $periodMonth)->where('is_complete', true)
                ->whereIn('employee_id', $employeeIds)->distinct('employee_id')->count('employee_id')
            : 0;

        $monthDate = Carbon::createFromFormat('!Y-m', $periodMonth);
        $monthStart = $monthDate->copy()->startOfMonth()->toDateString();
        $monthEnd = $monthDate->copy()->endOfMonth()->toDateString();

        $incidents = SafetyIncident::query()
            ->whereDate('incident_date', '>=', $monthStart)
            ->whereDate('incident_date', '<=', $monthEnd)
            ->when($departmentId !== null, fn ($q) => $q->where('department_id', $departmentId))
            ->get(['severity', 'status']);

        $trainedCount = $empCount > 0
            ? TrainingParticipation::query()->whereIn('employee_id', $employeeIds)
                ->whereIn('status', ['enrolled', 'completed'])->distinct('employee_id')->count('employee_id')
            : 0;

        $competencies = $empCount > 0
            ? EmployeeCompetency::query()->whereIn('employee_id', $employeeIds)->get(['current_level', 'target_level'])
            : collect();

        return [
            'comp_complete_count' => $compCompleteCount,
            'incidents' => $incidents,
            'trained_count' => $trainedCount,
            'competencies' => $competencies,
        ];
    }
}
