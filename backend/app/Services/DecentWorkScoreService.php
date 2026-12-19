<?php

namespace App\Services;

use App\Models\DecentWorkScore;
use App\Models\Department;
use App\Models\UserAccount;
use App\Services\DecentWork\DecentWorkConfigProvider;
use App\Services\DecentWork\DecentWorkDimensionCalculator;
use App\Services\DecentWork\DecentWorkScorePresenter;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class DecentWorkScoreService
{
    public function __construct(
        private readonly DecentWorkConfigProvider $configProvider,
        private readonly DecentWorkDimensionCalculator $calculator,
        private readonly DecentWorkScorePresenter $presenter,
    ) {}

    /**
     * Retrieve centralized NFR-07 weights, thresholds, and penalties for Decent Work Score.
     *
     * @return array<string, mixed>
     */
    public function getModelConfig(): array
    {
        return $this->configProvider->getModelConfig();
    }

    /**
     * Recalculate and persist 6-dimension Decent Work Scores per department in `decent_work_scores`.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function calculate(array $data, UserAccount $actor): array
    {
        $periodMonth = ! empty($data['period_month']) ? (string) $data['period_month'] : now()->format('Y-m');
        $departmentId = ! empty($data['department_id']) ? (int) $data['department_id'] : null;

        $scopedDepartments = Department::query()
            ->when($departmentId !== null, fn ($q) => $q->where('id', $departmentId))
            ->orderBy('name')
            ->get();

        $computed = $this->calculator->computeForDepartments($scopedDepartments, $periodMonth);
        $persisted = DB::transaction(fn () => $this->persistScores($computed, $periodMonth));

        $result = $this->list([
            'period_month' => $periodMonth,
            'department_id' => $departmentId,
        ], $actor);

        $result['recalculated_count'] = $persisted->count();

        return $result;
    }

    /**
     * Retrieve Decent Work Scores and aggregated dimension diagnostics across scoped departments.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $periodMonth = ! empty($filters['period_month']) ? (string) $filters['period_month'] : now()->format('Y-m');
        $departmentId = ! empty($filters['department_id']) ? (int) $filters['department_id'] : null;
        $statusFilter = $this->resolveStatusFilter($filters);
        $search = trim((string) ($filters['search'] ?? ''));

        $modelConfig = $this->configProvider->getModelConfig();
        $allDepartments = Department::query()
            ->withCount(['employees as active_employees_count' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('name')
            ->get();

        $scopedDepartments = $departmentId !== null
            ? $allDepartments->where('id', $departmentId)->values()
            : $allDepartments->values();

        $items = $this->buildFormattedItems($scopedDepartments, $periodMonth, $modelConfig);

        return [
            'filters' => [
                'period_month' => $periodMonth,
                'department_id' => $departmentId,
                'status_category' => $statusFilter,
                'search' => $search,
            ],
            'model_config' => $modelConfig,
            'summary' => $this->buildOrganizationSummary($items, $modelConfig['thresholds']),
            'decent_work_scores' => $this->applyListFilters($items, $statusFilter, $search),
            'departments' => $allDepartments->map(fn (Department $d) => [
                'id' => $d->id,
                'code' => $d->code,
                'name' => $d->name,
                'active_employees_count' => (int) ($d->active_employees_count ?? 0),
            ])->values()->all(),
        ];
    }

    /**
     * Load detailed diagnostics and historical trajectory for a stored Decent Work Score record.
     *
     * @return array<string, mixed>
     */
    public function find(DecentWorkScore $decentWorkScore, UserAccount $actor): array
    {
        $decentWorkScore->load('department');
        $modelConfig = $this->configProvider->getModelConfig();

        $department = $decentWorkScore->department;
        $computed = $this->calculator->computeForDepartments(
            $department ? collect([$department]) : collect(),
            $decentWorkScore->period_month
        )->keyBy('department_id');

        $formatted = $this->presenter->formatItem(
            $department ?? new Department(['id' => $decentWorkScore->department_id, 'code' => '-', 'name' => 'Departemen']),
            [
                'period_month' => $decentWorkScore->period_month,
                'persisted' => $decentWorkScore,
                'live' => $department ? $computed->get($department->id) : null,
                'model_config' => $modelConfig,
            ]
        );

        return [
            'decent_work_score' => $formatted,
            'model_config' => $modelConfig,
            'history' => $this->loadDepartmentHistory($decentWorkScore->department_id),
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $computed
     * @return Collection<int, DecentWorkScore>
     */
    private function persistScores(Collection $computed, string $periodMonth): Collection
    {
        return $computed->map(function (array $row) use ($periodMonth): DecentWorkScore {
            return DecentWorkScore::updateOrCreate(
                ['department_id' => $row['department_id'], 'period_month' => $periodMonth],
                [
                    'dim_workload_score' => $row['scores']['workload'],
                    'dim_wlb_score' => $row['scores']['wlb'],
                    'dim_compensation_score' => $row['scores']['compensation'],
                    'dim_safety_score' => $row['scores']['safety'],
                    'dim_voice_score' => $row['scores']['voice'],
                    'dim_competency_score' => $row['scores']['competency'],
                    'final_score' => $row['final_score'],
                    'status_category' => $row['status_category'],
                ]
            );
        });
    }

    /**
     * @param  Collection<int, Department>  $scopedDepartments
     * @param  array<string, mixed>  $modelConfig
     * @return Collection<int, array<string, mixed>>
     */
    private function buildFormattedItems(Collection $scopedDepartments, string $periodMonth, array $modelConfig): Collection
    {
        $deptIds = $scopedDepartments->pluck('id')->all();
        $persistedByDept = DecentWorkScore::query()
            ->whereIn('department_id', $deptIds ?: [0])
            ->where('period_month', $periodMonth)
            ->get()
            ->keyBy('department_id');

        $computedByDept = $this->calculator->computeForDepartments($scopedDepartments, $periodMonth)->keyBy('department_id');

        return $scopedDepartments->map(fn (Department $dept) => $this->presenter->formatItem($dept, [
            'period_month' => $periodMonth,
            'persisted' => $persistedByDept->get($dept->id),
            'live' => $computedByDept->get($dept->id),
            'model_config' => $modelConfig,
        ]));
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $items
     * @param  array{good: float, needs_attention: float}  $thresholds
     * @return array<string, mixed>
     */
    private function buildOrganizationSummary(Collection $items, array $thresholds): array
    {
        $total = $items->count();
        $orgScore = $total > 0 ? round((float) $items->avg('final_score'), 2) : 0.0;
        $avgDimensions = [
            'workload' => $total > 0 ? round((float) $items->avg('dim_workload_score'), 2) : 0.0,
            'wlb' => $total > 0 ? round((float) $items->avg('dim_wlb_score'), 2) : 0.0,
            'compensation' => $total > 0 ? round((float) $items->avg('dim_compensation_score'), 2) : 0.0,
            'safety' => $total > 0 ? round((float) $items->avg('dim_safety_score'), 2) : 0.0,
            'voice' => $total > 0 ? round((float) $items->avg('dim_voice_score'), 2) : 0.0,
            'competency' => $total > 0 ? round((float) $items->avg('dim_competency_score'), 2) : 0.0,
        ];

        return [
            'total_departments' => $total,
            'good_count' => $items->where('status_category', 'good')->count(),
            'needs_attention_count' => $items->where('status_category', 'needs_attention')->count(),
            'action_priority_count' => $items->where('status_category', 'action_priority')->count(),
            'persisted_count' => $items->where('is_persisted', true)->count(),
            'organization_score' => $orgScore,
            'organization_status' => $total > 0
                ? $this->configProvider->resolveStatusCategory($orgScore, $thresholds)
                : 'action_priority',
            'avg_dimensions' => $avgDimensions,
            'weakest_dimension' => $this->configProvider->resolveExtremeDimension($avgDimensions, true),
            'total_active_employees' => (int) $items->sum(fn (array $row) => $row['metrics']['active_employees_count'] ?? 0),
            'total_survey_responses' => (int) $items->sum(fn (array $row) => $row['metrics']['survey_responses_count'] ?? 0),
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $items
     * @return array<int, array<string, mixed>>
     */
    private function applyListFilters(Collection $items, string $statusFilter, string $search): array
    {
        $needle = mb_strtolower($search);

        return $items
            ->when($statusFilter !== '', fn (Collection $rows) => $rows->where('status_category', $statusFilter))
            ->when($needle !== '', function (Collection $rows) use ($needle) {
                return $rows->filter(function (array $item) use ($needle): bool {
                    $dept = $item['department'] ?? [];
                    $haystack = mb_strtolower(
                        ($dept['name'] ?? '').' '.($dept['code'] ?? '').' '.
                        ($item['weakest_dimension']['label'] ?? '').' '.($item['recommendation_note'] ?? '')
                    );

                    return str_contains($haystack, $needle);
                });
            })
            ->sort(fn (array $a, array $b) => $a['final_score'] !== $b['final_score']
                ? ($a['final_score'] <=> $b['final_score'])
                : strcmp($a['department']['name'] ?? '', $b['department']['name'] ?? ''))
            ->values()
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function loadDepartmentHistory(int $departmentId): array
    {
        return DecentWorkScore::query()
            ->where('department_id', $departmentId)
            ->orderByDesc('period_month')
            ->limit(6)
            ->get()
            ->sortBy('period_month')
            ->values()
            ->map(fn (DecentWorkScore $row) => [
                'id' => $row->id,
                'period_month' => $row->period_month,
                'dim_workload_score' => round((float) $row->dim_workload_score, 2),
                'dim_wlb_score' => round((float) $row->dim_wlb_score, 2),
                'dim_compensation_score' => round((float) $row->dim_compensation_score, 2),
                'dim_safety_score' => round((float) $row->dim_safety_score, 2),
                'dim_voice_score' => round((float) $row->dim_voice_score, 2),
                'dim_competency_score' => round((float) $row->dim_competency_score, 2),
                'final_score' => round((float) $row->final_score, 2),
                'status_category' => $row->status_category,
            ])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function resolveStatusFilter(array $filters): string
    {
        $val = (string) ($filters['status_category'] ?? '');

        return in_array($val, ['good', 'needs_attention', 'action_priority'], true) ? $val : '';
    }
}
