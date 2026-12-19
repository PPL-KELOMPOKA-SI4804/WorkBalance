<?php

namespace App\Services;

use App\Models\Department;
use App\Models\UserAccount;
use App\Services\Dashboard\DashboardMetricsAssembler;
use App\Services\Dashboard\ManagerDashboardDataLoader;
use App\Services\Workload\WorkloadPeriodContext;
use App\Services\Workload\WorkloadRiskCalculator;

class ManagerDashboardService
{
    public function __construct(
        private readonly ManagerDashboardDataLoader $dataLoader,
        private readonly DashboardMetricsAssembler $assembler,
        private readonly WorkloadRiskCalculator $workloadCalculator,
    ) {}

    /**
     * Build the team condition, workload risk, decent work dimensions, and workplace issues summary.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function getSummary(array $filters, UserAccount $actor): array
    {
        $departmentId = ! empty($filters['department_id']) ? (int) $filters['department_id'] : null;
        $search = trim((string) ($filters['search'] ?? ''));

        $periodMonth = $this->dataLoader->resolvePeriodMonth($filters['period_month'] ?? null);
        [$periodWeek, $weekStart, $weekEnd] = $this->dataLoader->resolveWeekWindow(
            $filters['period_week'] ?? null,
            $periodMonth
        );

        $context = WorkloadPeriodContext::fromDashboardWindow([
            'period_week' => $periodWeek,
            'period_month' => $periodMonth,
            'week_start' => $weekStart,
            'week_end' => $weekEnd,
        ], $this->workloadCalculator->getThresholds());

        $datasets = $this->dataLoader->loadSummaryDatasets($departmentId, $context);
        $prioritiesAll = $this->assembler->buildEmployeePriorities(
            $datasets['scoped_employees'],
            $datasets['workload'],
            $context
        );

        $issuesSummary = $this->assembler->buildIssuesSummary($datasets['scoped_issues'], $search);
        $surveyAggregate = $this->dataLoader->computeSurveyAggregate(
            $datasets['target_survey'],
            $periodMonth,
            $datasets['scoped_employee_ids']
        );

        $decentWorkResult = $this->assembler->buildDecentWorkDimensions([
            'employee_ids' => $datasets['scoped_employee_ids'],
            'priorities' => $prioritiesAll,
            'period_month' => $periodMonth,
            'department_id' => $departmentId,
            'survey' => $surveyAggregate,
            'total_issues' => $issuesSummary['counts']['total'],
            'resolved_issues' => $issuesSummary['counts']['resolved'],
        ]);

        $departmentsToCompare = $departmentId !== null
            ? $datasets['all_departments']->where('id', $departmentId)->values()
            : $datasets['all_departments'];

        $kpiSummary = $this->assembler->buildKpiSummary(
            $prioritiesAll,
            $decentWorkResult,
            $issuesSummary['counts']
        );

        return [
            'filters' => [
                'department_id' => $departmentId,
                'period_month' => $periodMonth,
                'period_week' => $periodWeek,
                'week_start' => $weekStart->toDateString(),
                'week_end' => $weekEnd->toDateString(),
                'search' => $search,
            ],
            'departments' => $datasets['all_departments']->map(fn (Department $dept) => [
                'id' => $dept->id,
                'code' => $dept->code,
                'name' => $dept->name,
                'active_employees_count' => (int) ($dept->active_employees_count ?? 0),
            ])->values()->all(),
            'kpi_summary' => $kpiSummary,
            'decent_work_dimensions' => $decentWorkResult['dimensions'],
            'department_comparison' => $this->assembler->buildDepartmentComparison($departmentsToCompare, $datasets, $context),
            'employee_priorities' => $this->assembler->filterAndSortPriorities($prioritiesAll, $search),
            'workplace_issues_summary' => $issuesSummary,
            'survey_wellbeing_summary' => $surveyAggregate,
            'priority_highlights' => $this->assembler->buildPriorityHighlights([
                'kpi' => $kpiSummary,
                'priorities' => $prioritiesAll,
                'dimensions' => $decentWorkResult['dimensions'],
                'issues' => $datasets['scoped_issues'],
            ]),
        ];
    }
}
