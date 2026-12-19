<?php

namespace App\Services;

use App\Models\Department;
use App\Models\Employee;
use App\Models\Recommendation;
use App\Models\UserAccount;
use App\Services\Recommendations\RecommendationRuleEvaluator;
use Illuminate\Support\Collection;

class RecommendationEngine
{
    public function __construct(private readonly RecommendationRuleEvaluator $evaluator) {}

    /**
     * Retrieve configurable NFR-07 thresholds for the deterministic recommendation rules.
     *
     * @return array<string, float|int>
     */
    public function getThresholds(): array
    {
        return $this->evaluator->getThresholds();
    }

    /**
     * Generate or refresh deterministic rule-based recommendations across 3 triggers (FR-20).
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function generate(array $filters, UserAccount $actor): array
    {
        $period = ! empty($filters['period']) ? (string) $filters['period'] : now()->format('Y-m');
        $departmentId = ! empty($filters['department_id']) ? (int) $filters['department_id'] : null;
        $thresholds = $this->evaluator->getThresholds();

        $scopedEmployees = Employee::query()
            ->where('status', 'active')
            ->when($departmentId !== null, fn ($q) => $q->where('department_id', $departmentId))
            ->with(['department:id,code,name', 'position:id,title'])
            ->orderBy('full_name')->get()->keyBy('id');

        $scopedDepartments = Department::query()
            ->when($departmentId !== null, fn ($q) => $q->where('id', $departmentId))
            ->orderBy('name')->get()->keyBy('id');

        $candidates = collect()
            ->merge($this->evaluator->evaluateWorkloadRiskRule($scopedEmployees, $period))
            ->merge($this->evaluator->evaluateLowestDimensionRule($scopedDepartments, $period, $thresholds))
            ->merge($this->evaluator->evaluateCompetencyGapRule($scopedEmployees, $period, $thresholds));

        $counts = $this->evaluator->upsertCandidates($candidates);

        $result = $this->list([
            'period' => $period,
            'department_id' => $departmentId,
        ], $actor);

        $result['generated_count'] = $counts['created'];
        $result['updated_count'] = $counts['updated'];
        $result['evaluated_count'] = $candidates->count();

        return $result;
    }

    /**
     * List rule-based recommendations with department enrichment and non-N+1 lookups.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $parsed = $this->parseListFilters($filters);
        $allDepartments = Department::query()->select(['id', 'code', 'name'])->orderBy('name')->get();
        $enriched = $this->loadAndFormatRecommendations($parsed['period'], $allDepartments->keyBy('id'));

        $deptScoped = $parsed['department_id'] !== null
            ? $enriched->where('department_id', $parsed['department_id'])->values()
            : $enriched->values();

        return [
            'filters' => $parsed,
            'thresholds' => $this->evaluator->getThresholds(),
            'summary' => $this->buildSummary($deptScoped),
            'recommendations' => $this->applyListFilters($deptScoped, $parsed),
            'departments' => $allDepartments->map(fn (Department $d) => [
                'id' => $d->id,
                'code' => $d->code,
                'name' => $d->name,
            ])->values()->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function parseListFilters(array $filters): array
    {
        $trigger = (string) ($filters['trigger_source'] ?? '');
        $priority = (string) ($filters['priority'] ?? '');
        $targetType = (string) ($filters['target_type'] ?? '');

        return [
            'period' => ! empty($filters['period']) ? (string) $filters['period'] : '',
            'department_id' => ! empty($filters['department_id']) ? (int) $filters['department_id'] : null,
            'target_type' => in_array($targetType, ['employee', 'department'], true) ? $targetType : '',
            'trigger_source' => $this->evaluator->hasTrigger($trigger) ? $trigger : '',
            'priority' => $this->evaluator->priorityRank($priority) < 9 ? $priority : '',
            'is_adopted' => $filters['is_adopted'] ?? '',
            'search' => trim((string) ($filters['search'] ?? '')),
        ];
    }

    /**
     * @param  Collection<int, Department>  $departmentsById
     * @return Collection<int, array<string, mixed>>
     */
    private function loadAndFormatRecommendations(string $period, Collection $departmentsById): Collection
    {
        $rows = Recommendation::query()
            ->withCount('improvementActions')
            ->when($period !== '', fn ($q) => $q->where('period', $period))
            ->orderByDesc('id')
            ->get();

        $employeeTargetIds = $rows->where('target_type', 'employee')->pluck('target_id')->unique()->values()->all();
        $employeesById = Employee::query()
            ->whereIn('id', $employeeTargetIds ?: [0])
            ->with(['department:id,code,name', 'position:id,title'])
            ->get()->keyBy('id');

        return $rows->map(fn (Recommendation $rec) => $this->evaluator->formatRecommendation($rec, $employeesById, $departmentsById));
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $deptScoped
     * @return array<string, mixed>
     */
    private function buildSummary(Collection $deptScoped): array
    {
        return [
            'total' => $deptScoped->count(),
            'adopted_count' => $deptScoped->where('is_adopted', true)->count(),
            'pending_count' => $deptScoped->where('is_adopted', false)->count(),
            'critical_count' => $deptScoped->where('priority', 'critical')->count(),
            'high_count' => $deptScoped->where('priority', 'high')->count(),
            'medium_count' => $deptScoped->where('priority', 'medium')->count(),
            'low_count' => $deptScoped->where('priority', 'low')->count(),
            'by_trigger' => [
                'workload_risk_high' => $deptScoped->where('trigger_source', 'workload_risk_high')->count(),
                'decent_work_lowest_dimension' => $deptScoped->where('trigger_source', 'decent_work_lowest_dimension')->count(),
                'competency_gap' => $deptScoped->where('trigger_source', 'competency_gap')->count(),
            ],
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $deptScoped
     * @param  array<string, mixed>  $filters
     * @return array<int, array<string, mixed>>
     */
    private function applyListFilters(Collection $deptScoped, array $filters): array
    {
        $adoptedVal = strtolower((string) $filters['is_adopted']);
        $needle = mb_strtolower($filters['search']);

        return $deptScoped
            ->when($filters['target_type'] !== '', fn (Collection $items) => $items->where('target_type', $filters['target_type']))
            ->when($filters['trigger_source'] !== '', fn (Collection $items) => $items->where('trigger_source', $filters['trigger_source']))
            ->when($filters['priority'] !== '', fn (Collection $items) => $items->where('priority', $filters['priority']))
            ->when(in_array($adoptedVal, ['1', 'true', 'yes', '0', 'false', 'no'], true), function (Collection $items) use ($adoptedVal) {
                return $items->where('is_adopted', in_array($adoptedVal, ['1', 'true', 'yes'], true));
            })
            ->when($needle !== '', fn (Collection $items) => $items->filter(fn (array $item) => $this->matchesSearch($item, $needle)))
            ->sort($this->recommendationComparator())
            ->values()->all();
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function matchesSearch(array $item, string $needle): bool
    {
        $haystack = mb_strtolower(
            ($item['title'] ?? '').' '.($item['suggested_action'] ?? '').' '.
            ($item['trigger_label'] ?? '').' '.($item['target']['name'] ?? '').' '.
            ($item['target']['code'] ?? '').' '.($item['department']['name'] ?? '')
        );

        return str_contains($haystack, $needle);
    }

    private function recommendationComparator(): \Closure
    {
        return function (array $a, array $b): int {
            if ($a['is_adopted'] !== $b['is_adopted']) {
                return $a['is_adopted'] ? 1 : -1;
            }
            $rankA = $this->evaluator->priorityRank($a['priority']);
            $rankB = $this->evaluator->priorityRank($b['priority']);

            return $rankA !== $rankB ? ($rankA <=> $rankB) : ($b['id'] <=> $a['id']);
        };
    }
}
