<?php

namespace App\Services;

use App\Models\Department;
use App\Models\UserAccount;
use App\Services\Dashboard\DashboardMetricsAssembler;
use App\Services\Dashboard\ManagerDashboardDataLoader;
use App\Services\Workload\WorkloadPeriodContext;
use App\Services\Workload\WorkloadRiskCalculator;
use Illuminate\Support\Collection;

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
        $parsed = $this->resolveFilterWindow($filters);
        $context = $this->buildPeriodContext($parsed);
        $datasets = $this->dataLoader->loadSummaryDatasets($parsed['department_id'], $context);

        return $this->assembleSummaryPayload($parsed, $context, $datasets);
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function resolveFilterWindow(array $filters): array
    {
        $periodMonth = $this->dataLoader->resolvePeriodMonth($filters['period_month'] ?? null);
        [$periodWeek, $weekStart, $weekEnd] = $this->dataLoader->resolveWeekWindow(
            $filters['period_week'] ?? null,
            $periodMonth
        );

        return [
            'department_id' => ! empty($filters['department_id']) ? (int) $filters['department_id'] : null,
            'search' => trim((string) ($filters['search'] ?? '')),
            'period_month' => $periodMonth,
            'period_week' => $periodWeek,
            'week_start' => $weekStart,
            'week_end' => $weekEnd,
        ];
    }

    /**
     * @param  array<string, mixed>  $parsed
     */
    private function buildPeriodContext(array $parsed): WorkloadPeriodContext
    {
        return WorkloadPeriodContext::fromDashboardWindow([
            'period_week' => $parsed['period_week'],
            'period_month' => $parsed['period_month'],
            'week_start' => $parsed['week_start'],
            'week_end' => $parsed['week_end'],
        ], $this->workloadCalculator->getThresholds());
    }

    /**
     * @param  array<string, mixed>  $parsed
     * @param  array<string, mixed>  $datasets
     * @return array<string, mixed>
     */
    private function assembleSummaryPayload(
        array $parsed,
        WorkloadPeriodContext $context,
        array $datasets
    ): array {
        $prioritiesAll = $this->assembler->buildEmployeePriorities(
            $datasets['scoped_employees'],
            $datasets['workload'],
            $context
        );
        $issuesSummary = $this->assembler->buildIssuesSummary($datasets['scoped_issues'], $parsed['search']);
        $surveyAggregate = $this->dataLoader->computeSurveyAggregate(
            $datasets['target_survey'],
            $parsed['period_month'],
            $datasets['scoped_employee_ids']
        );
        $decentWorkResult = $this->assembler->buildDecentWorkDimensions([
            'employee_ids' => $datasets['scoped_employee_ids'],
            'priorities' => $prioritiesAll,
            'period_month' => $parsed['period_month'],
            'department_id' => $parsed['department_id'],
            'survey' => $surveyAggregate,
            'total_issues' => $issuesSummary['counts']['total'],
            'resolved_issues' => $issuesSummary['counts']['resolved'],
        ]);
        $kpiSummary = $this->assembler->buildKpiSummary(
            $prioritiesAll,
            $decentWorkResult,
            $issuesSummary['counts']
        );
        $departmentsToCompare = $parsed['department_id'] !== null
            ? $datasets['all_departments']->where('id', $parsed['department_id'])->values()
            : $datasets['all_departments'];

        return [
            'filters' => [
                'department_id' => $parsed['department_id'],
                'period_month' => $parsed['period_month'],
                'period_week' => $parsed['period_week'],
                'week_start' => $parsed['week_start']->toDateString(),
                'week_end' => $parsed['week_end']->toDateString(),
                'search' => $parsed['search'],
            ],
            'departments' => $this->formatDepartmentOptions($datasets['all_departments']),
            'kpi_summary' => $kpiSummary,
            'decent_work_dimensions' => $decentWorkResult['dimensions'],
            'decent_work_meta' => $decentWorkResult['meta'],
            'workload_risk_breakdown' => $this->assembler->buildWorkloadRiskBreakdown($prioritiesAll, $context),
            'department_comparison' => $this->assembler->buildDepartmentComparison($departmentsToCompare, $datasets, $context),
            'employee_priorities' => $this->assembler->filterAndSortPriorities($prioritiesAll, $parsed['search']),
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

    /**
     * @param  Collection<int, Department>  $departments
     * @return array<int, array<string, mixed>>
     */
    private function formatDepartmentOptions(Collection $departments): array
    {
        return $departments->map(fn (Department $dept) => [
            'id' => $dept->id,
            'code' => $dept->code,
            'name' => $dept->name,
            'active_employees_count' => (int) ($dept->active_employees_count ?? 0),
        ])->values()->all();
    }
}
