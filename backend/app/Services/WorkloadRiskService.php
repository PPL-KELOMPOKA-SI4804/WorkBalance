<?php

namespace App\Services;

use App\Models\Department;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\Overtime;
use App\Models\TaskAssignment;
use App\Models\UserAccount;
use App\Models\WorkloadRisk;
use App\Models\WorkLog;
use App\Services\Workload\EmployeeWorkloadSnapshot;
use App\Services\Workload\WorkloadPeriodContext;
use App\Services\Workload\WorkloadRiskCalculator;
use App\Services\Workload\WorkloadRiskPresenter;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

class WorkloadRiskService
{
    public function __construct(
        private readonly WorkloadRiskCalculator $calculator,
        private readonly WorkloadRiskPresenter $presenter,
    ) {}

    /**
     * Centralized model thresholds and indicator weights (NFR-07 configurable).
     *
     * @return array<string, mixed>
     */
    public function getThresholds(): array
    {
        return $this->calculator->getThresholds();
    }

    /**
     * Recalculate and persist Workload Risk records in `workload_risks` for target scope.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function calculate(array $data, UserAccount $actor): array
    {
        $context = WorkloadPeriodContext::fromRequest(
            $data['period_week'] ?? null,
            $data['period_month'] ?? null,
            $this->calculator->getThresholds()
        );

        $departmentId = ! empty($data['department_id']) ? (int) $data['department_id'] : null;
        $employeeId = ! empty($data['employee_id']) ? (int) $data['employee_id'] : null;

        $targetEmployees = $this->resolveScopedEmployees($departmentId, $employeeId);
        $recalculated = $this->syncEmployeesWorkloadRisks($targetEmployees, $context);

        $listResult = $this->list([
            'period_week' => $context->periodWeek,
            'period_month' => $context->periodMonth,
            'department_id' => $departmentId,
            'employee_id' => $employeeId,
        ], $actor);

        $listResult['recalculated_count'] = $recalculated->count();

        return $listResult;
    }

    /**
     * Retrieve persisted & synchronized Workload Risk analyses scoped by actor role.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $this->guardEmployeeScope($filters, $actor);

        $thresholds = $this->calculator->getThresholds();
        $context = WorkloadPeriodContext::fromRequest(
            $filters['period_week'] ?? null,
            $filters['period_month'] ?? null,
            $thresholds
        );

        $departmentId = $actor->role === 'employee' ? null : (! empty($filters['department_id']) ? (int) $filters['department_id'] : null);
        $requestedEmployeeId = $actor->role === 'employee'
            ? ($actor->employee?->id ?? 0)
            : (! empty($filters['employee_id']) ? (int) $filters['employee_id'] : null);

        $scopedEmployees = $this->resolveScopedEmployees($departmentId, $requestedEmployeeId);
        $computedRows = $this->syncEmployeesWorkloadRisks($scopedEmployees, $context);
        $summary = $this->buildSummary($computedRows);
        $filteredRows = $this->applyListFilters($computedRows, $filters);

        return [
            'filters' => [
                'period_week' => $context->periodWeek,
                'period_month' => $context->periodMonth,
                'week_start' => $context->weekStart->toDateString(),
                'week_end' => $context->weekEnd->toDateString(),
                'department_id' => ! empty($filters['department_id']) ? (int) $filters['department_id'] : null,
                'employee_id' => ! empty($filters['employee_id']) ? (int) $filters['employee_id'] : null,
                'risk_category' => $this->resolveRiskCategoryFilter($filters),
                'is_overridden' => $filters['is_overridden'] ?? '',
                'search' => trim((string) ($filters['search'] ?? '')),
            ],
            'thresholds' => $thresholds,
            'workload_risks' => $filteredRows,
            'summary' => $summary,
            'departments' => Department::query()->select(['id', 'code', 'name'])->orderBy('name')->get(),
            'employees' => $this->resolveFilterEmployees($actor),
        ];
    }

    /**
     * Load detailed Workload Risk diagnostics for a single stored record with RBAC guard.
     *
     * @return array<string, mixed>
     */
    public function find(WorkloadRisk $workloadRisk, UserAccount $actor): array
    {
        if ($actor->role === 'employee' && $workloadRisk->employee_id !== ($actor->employee?->id ?? 0)) {
            throw new AccessDeniedHttpException('Anda hanya dapat mengakses analisis risiko beban kerja milik Anda sendiri.');
        }

        $workloadRisk->load(['employee.department', 'employee.position', 'employee.employmentType']);

        $context = WorkloadPeriodContext::fromRequest(
            $workloadRisk->period_week,
            $workloadRisk->period_month,
            $this->calculator->getThresholds()
        );
        $employee = $workloadRisk->employee;
        $datasets = $this->loadDatasets([$employee->id], $context, true);

        $snapshot = new EmployeeWorkloadSnapshot(
            $employee,
            $datasets['logs']->get($employee->id, collect()),
            $datasets['overtimes']->get($employee->id, collect()),
            $datasets['leaves']->get($employee->id, collect()),
            $datasets['assignments']->get($employee->id, collect())
        );
        $diagnostics = $this->calculator->calculate($snapshot, $context);

        $payload = $this->presenter->formatRiskPayload($workloadRisk, $employee, $diagnostics);
        $payload['active_assignments'] = $snapshot->activeAssignments->values()->all();
        $payload['week_work_logs'] = $snapshot->weekLogs->values()->all();

        return $payload;
    }

    /**
     * @param  Collection<int, Employee>  $employees
     * @return Collection<int, array<string, mixed>>
     */
    private function syncEmployeesWorkloadRisks(Collection $employees, WorkloadPeriodContext $context): Collection
    {
        if ($employees->isEmpty()) {
            return collect();
        }

        $datasets = $this->loadDatasets($employees->pluck('id')->all(), $context);

        return DB::transaction(function () use ($employees, $datasets, $context) {
            return $employees->map(function (Employee $employee) use ($datasets, $context) {
                $snapshot = new EmployeeWorkloadSnapshot(
                    $employee,
                    $datasets['logs']->get($employee->id, collect()),
                    $datasets['overtimes']->get($employee->id, collect()),
                    $datasets['leaves']->get($employee->id, collect()),
                    $datasets['assignments']->get($employee->id, collect())
                );
                $diagnostics = $this->calculator->calculate($snapshot, $context);

                $record = WorkloadRisk::updateOrCreate(
                    ['employee_id' => $employee->id, 'period_week' => $context->periodWeek],
                    [
                        'period_month' => $context->periodMonth,
                        'weekly_hours_score' => $diagnostics['weekly_hours_score'],
                        'overtime_score' => $diagnostics['overtime_score'],
                        'task_load_score' => $diagnostics['task_load_score'],
                        'deadline_pressure_score' => $diagnostics['deadline_pressure_score'],
                        'final_score' => $diagnostics['final_score'],
                        'risk_category' => $diagnostics['risk_category'],
                        'is_overridden' => $diagnostics['is_overridden'],
                    ]
                );

                return $this->presenter->formatRiskPayload($record, $employee, $diagnostics);
            })->values();
        });
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function guardEmployeeScope(array $filters, UserAccount $actor): void
    {
        if (
            $actor->role === 'employee'
            && isset($filters['employee_id'])
            && $filters['employee_id'] !== ''
            && (int) $filters['employee_id'] !== ($actor->employee?->id ?? 0)
        ) {
            throw new AccessDeniedHttpException('Anda hanya dapat melihat analisis risiko beban kerja milik Anda sendiri.');
        }
    }

    /**
     * @return Collection<int, Employee>
     */
    private function resolveScopedEmployees(?int $departmentId, ?int $employeeId): Collection
    {
        return Employee::query()
            ->where('status', 'active')
            ->with(['department', 'position', 'employmentType'])
            ->when($departmentId !== null, fn ($q) => $q->where('department_id', $departmentId))
            ->when($employeeId !== null, fn ($q) => $q->where('id', $employeeId))
            ->orderBy('employee_code')
            ->get();
    }

    /**
     * @param  array<int, int>  $employeeIds
     * @return array<string, Collection<int, Collection<int, mixed>>>
     */
    private function loadDatasets(array $employeeIds, WorkloadPeriodContext $context, bool $detailed = false): array
    {
        $start = $context->weekStart->toDateString();
        $end = $context->weekEnd->toDateString();

        $logsQuery = WorkLog::query()
            ->whereIn('employee_id', $employeeIds)
            ->whereDate('work_date', '>=', $start)
            ->whereDate('work_date', '<=', $end);

        $overtimeQuery = Overtime::query()
            ->whereIn('employee_id', $employeeIds)
            ->where('status', 'approved')
            ->whereDate('overtime_date', '>=', $start)
            ->whereDate('overtime_date', '<=', $end);

        $assignmentsQuery = TaskAssignment::query()
            ->whereIn('employee_id', $employeeIds)
            ->whereIn('status', ['assigned', 'in_progress'])
            ->whereHas('task', fn ($tq) => $tq->where('status', '!=', 'cancelled'));

        if ($detailed) {
            $logsQuery->with('taskAssignment.task:id,title')->orderByDesc('work_date');
            $overtimeQuery->orderByDesc('overtime_date');
            $assignmentsQuery->with('task:id,title,estimated_hours,priority,due_date,status')->orderBy('deadline');
        } else {
            $assignmentsQuery->with('task:id,estimated_hours,priority,status');
        }

        $leaves = LeaveRequest::query()
            ->whereIn('employee_id', $employeeIds)
            ->where('status', 'approved')
            ->whereDate('start_date', '<=', $end)
            ->whereDate('end_date', '>=', $start)
            ->get()
            ->groupBy('employee_id');

        return [
            'logs' => $logsQuery->get()->groupBy('employee_id'),
            'overtimes' => $overtimeQuery->get()->groupBy('employee_id'),
            'leaves' => $leaves,
            'assignments' => $assignmentsQuery->get()->groupBy('employee_id'),
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $rows
     * @return array<string, mixed>
     */
    private function buildSummary(Collection $rows): array
    {
        $total = $rows->count();

        return [
            'total_employees' => $total,
            'high_risk_count' => $rows->where('risk_category', 'high')->count(),
            'medium_risk_count' => $rows->where('risk_category', 'medium')->count(),
            'low_risk_count' => $rows->where('risk_category', 'low')->count(),
            'overridden_count' => $rows->where('is_overridden', true)->count(),
            'avg_final_score' => $total > 0 ? round((float) $rows->avg('final_score'), 2) : 0.0,
            'avg_weekly_hours_score' => $total > 0 ? round((float) $rows->avg('weekly_hours_score'), 2) : 0.0,
            'avg_overtime_score' => $total > 0 ? round((float) $rows->avg('overtime_score'), 2) : 0.0,
            'avg_task_load_score' => $total > 0 ? round((float) $rows->avg('task_load_score'), 2) : 0.0,
            'avg_deadline_pressure_score' => $total > 0 ? round((float) $rows->avg('deadline_pressure_score'), 2) : 0.0,
            'total_weekly_hours' => round((float) $rows->sum(fn ($item) => (float) ($item['metrics']['weekly_hours_total'] ?? 0)), 2),
            'total_active_estimated_hours' => round((float) $rows->sum(fn ($item) => (float) ($item['metrics']['active_estimated_hours'] ?? 0)), 2),
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $rows
     * @param  array<string, mixed>  $filters
     * @return array<int, array<string, mixed>>
     */
    private function applyListFilters(Collection $rows, array $filters): array
    {
        $category = $this->resolveRiskCategoryFilter($filters);
        $overrideVal = strtolower((string) ($filters['is_overridden'] ?? ''));
        $search = mb_strtolower(trim((string) ($filters['search'] ?? '')));

        return $rows
            ->when($category !== '', fn (Collection $c) => $c->where('risk_category', $category))
            ->when(in_array($overrideVal, ['1', 'true', 'yes', '0', 'false', 'no'], true), function (Collection $c) use ($overrideVal) {
                return $c->where('is_overridden', in_array($overrideVal, ['1', 'true', 'yes'], true));
            })
            ->when($search !== '', fn (Collection $c) => $c->filter(fn (array $item) => $this->matchesSearch($item, $search)))
            ->sort($this->sortComparator())
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function matchesSearch(array $item, string $needle): bool
    {
        $emp = $item['employee'] ?? [];
        $haystack = mb_strtolower(
            ($emp['full_name'] ?? '').' '.
            ($emp['employee_code'] ?? '').' '.
            ($emp['position']['title'] ?? '').' '.
            ($emp['department']['name'] ?? '').' '.
            ($emp['department']['code'] ?? '').' '.
            ($item['recommendation_note'] ?? '')
        );

        return str_contains($haystack, $needle);
    }

    private function sortComparator(): \Closure
    {
        return function (array $a, array $b): int {
            if ($a['is_overridden'] !== $b['is_overridden']) {
                return $a['is_overridden'] ? -1 : 1;
            }
            if ($a['final_score'] !== $b['final_score']) {
                return $b['final_score'] <=> $a['final_score'];
            }

            return strcmp($a['employee']['employee_code'] ?? '', $b['employee']['employee_code'] ?? '');
        };
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function resolveRiskCategoryFilter(array $filters): string
    {
        $val = (string) ($filters['risk_category'] ?? '');

        return in_array($val, ['low', 'medium', 'high'], true) ? $val : '';
    }

    /**
     * @return Collection<int, mixed>
     */
    private function resolveFilterEmployees(UserAccount $actor): Collection
    {
        if ($actor->role === 'employee') {
            return $actor->employee
                ? collect([[
                    'id' => $actor->employee->id,
                    'employee_code' => $actor->employee->employee_code,
                    'full_name' => $actor->employee->full_name,
                    'department_id' => $actor->employee->department_id,
                ]])
                : collect();
        }

        return Employee::query()
            ->where('status', 'active')
            ->select(['id', 'employee_code', 'full_name', 'department_id'])
            ->orderBy('full_name')
            ->get();
    }
}
