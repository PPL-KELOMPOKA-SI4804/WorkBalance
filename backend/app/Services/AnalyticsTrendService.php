<?php

namespace App\Services;

use App\Models\Department;
use App\Models\UserAccount;
use App\Services\Analytics\TrendDatasetLoader;
use App\Services\Analytics\TrendSeriesAggregator;
use App\Services\DecentWork\DecentWorkConfigProvider;

class AnalyticsTrendService
{
    public function __construct(
        private readonly DecentWorkConfigProvider $configProvider,
        private readonly TrendDatasetLoader $loader,
        private readonly TrendSeriesAggregator $aggregator,
    ) {}

    /**
     * Retrieve configurable Decent Work dimension weights (NFR-07).
     *
     * @return array<string, float>
     */
    public function getDecentWorkWeights(): array
    {
        return $this->configProvider->getNormalizedWeights();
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

        $monthsList = $this->loader->resolveMonthWindow(
            $filters['period_from'] ?? null,
            $filters['period_to'] ?? null,
            $monthsCount
        );

        $datasets = $this->loader->loadDatasets($departmentId, $monthsList);
        $monthlySeries = $this->aggregator->buildMonthlySeries($datasets, $monthsList);
        $weeklyTrends = $this->aggregator->buildWeeklySeries($datasets['persisted_risks']);

        $latestPeriod = $monthsList[count($monthsList) - 1];
        $previousPeriod = $monthsList[count($monthsList) - 2];

        $departmentComparison = $this->aggregator->buildDepartmentComparison(
            $datasets['scoped_departments'],
            $monthlySeries['matrix'],
            $latestPeriod,
            $previousPeriod
        );

        return [
            'filters' => [
                'department_id' => $departmentId,
                'period_from' => $monthsList[0],
                'period_to' => $latestPeriod,
                'months' => count($monthsList),
                'granularity' => $granularity,
            ],
            'summary' => $this->aggregator->buildSummary([
                'period_from' => $monthsList[0],
                'latest_period' => $latestPeriod,
                'previous_period' => $previousPeriod,
                'months_count' => count($monthsList),
                'granularity' => $granularity,
                'monthly_trends' => $monthlySeries['monthly_trends'],
                'department_comparison' => $departmentComparison,
            ]),
            'monthly_trends' => $monthlySeries['monthly_trends'],
            'weekly_trends' => $weeklyTrends,
            'department_comparison' => $departmentComparison,
            'departments' => $datasets['all_departments']->map(fn (Department $d) => [
                'id' => $d->id,
                'code' => $d->code,
                'name' => $d->name,
                'active_employees_count' => (int) ($d->active_employees_count ?? 0),
            ])->values()->all(),
        ];
    }
}
