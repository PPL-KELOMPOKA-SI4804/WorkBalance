<?php

namespace App\Services\Analytics;

use App\Models\Compensation;
use App\Models\DecentWorkScore;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\SafetyIncident;
use App\Models\TrainingParticipation;
use App\Models\WorkloadRisk;
use App\Models\WorkLog;
use App\Models\WorkplaceIssue;
use App\Services\DecentWork\DecentWorkDimensionCalculator;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class TrendDatasetLoader
{
    public function __construct(private readonly DecentWorkDimensionCalculator $dimensionCalculator) {}

    /**
     * Resolve chronological YYYY-MM list between period_from and period_to or trailing N months.
     *
     * @return list<string>
     */
    public function resolveMonthWindow(?string $periodFrom, ?string $periodTo, int $monthsCount): array
    {
        if (is_string($periodFrom) && $periodFrom !== '' && is_string($periodTo) && $periodTo !== '') {
            $cursor = Carbon::createFromFormat('!Y-m', $periodFrom)->startOfMonth();
            $end = Carbon::createFromFormat('!Y-m', $periodTo)->startOfMonth();
        } elseif (is_string($periodTo) && $periodTo !== '') {
            $end = Carbon::createFromFormat('!Y-m', $periodTo)->startOfMonth();
            $cursor = $end->copy()->subMonths($monthsCount - 1);
        } elseif (is_string($periodFrom) && $periodFrom !== '') {
            $cursor = Carbon::createFromFormat('!Y-m', $periodFrom)->startOfMonth();
            $end = $cursor->copy()->addMonths($monthsCount - 1);
        } else {
            $end = now()->startOfMonth();
            $cursor = $end->copy()->subMonths($monthsCount - 1);
        }

        $months = [];
        while ($cursor->lte($end) && count($months) < 12) {
            $months[] = $cursor->format('Y-m');
            $cursor->addMonth();
        }

        if (count($months) < 2) {
            $first = Carbon::createFromFormat('!Y-m', $months[0])->startOfMonth();
            array_unshift($months, $first->copy()->subMonth()->format('Y-m'));
        }

        return $months;
    }

    /**
     * Load multi-period operational metrics and NFR-02 strict survey aggregates in batch.
     *
     * @param  list<string>  $monthsList
     * @return array<string, mixed>
     */
    public function loadDatasets(?int $departmentId, array $monthsList): array
    {
        $allDepartments = Department::query()
            ->withCount(['employees as active_employees_count' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('name')->get();

        $scopedDepartments = $departmentId !== null
            ? $allDepartments->where('id', $departmentId)->values()
            : $allDepartments->values();
        $scopedDeptIds = $scopedDepartments->pluck('id')->all();

        $scopedEmployees = Employee::query()
            ->where('status', 'active')
            ->when($scopedDeptIds !== [], fn ($q) => $q->whereIn('department_id', $scopedDeptIds), fn ($q) => $q->whereRaw('1 = 0'))
            ->get(['id', 'department_id']);

        $empIds = $scopedEmployees->pluck('id')->all();
        $empFilter = $empIds ?: [0];
        $deptFilter = $scopedDeptIds ?: [0];
        $windowStart = Carbon::createFromFormat('!Y-m', $monthsList[0])->startOfMonth()->toDateString();
        $windowEnd = Carbon::createFromFormat('!Y-m', $monthsList[count($monthsList) - 1])->endOfMonth()->toDateString();

        $persistedRisks = WorkloadRisk::query()
            ->whereIn('employee_id', $empFilter)->whereIn('period_month', $monthsList)->get();

        return [
            'all_departments' => $allDepartments,
            'scoped_departments' => $scopedDepartments,
            'emp_ids_by_dept' => $scopedEmployees->groupBy('department_id')->map(fn (Collection $rows) => $rows->pluck('id')->all()),
            'persisted_dw' => DecentWorkScore::query()->whereIn('department_id', $deptFilter)->whereIn('period_month', $monthsList)->get()
                ->keyBy(fn (DecentWorkScore $row) => $row->department_id.'|'.$row->period_month),
            'persisted_risks' => $persistedRisks,
            'risks_by_emp_month' => $persistedRisks->groupBy(fn (WorkloadRisk $r) => $r->employee_id.'|'.$r->period_month),
            'work_logs' => WorkLog::query()->whereIn('employee_id', $empFilter)->whereDate('work_date', '>=', $windowStart)->whereDate('work_date', '<=', $windowEnd)->get(['employee_id', 'work_date', 'hours_spent']),
            'issues' => WorkplaceIssue::query()->whereIn('department_id', $deptFilter)->whereDate('created_at', '>=', $windowStart)->whereDate('created_at', '<=', $windowEnd)->get(['department_id', 'status', 'created_at']),
            'incidents' => SafetyIncident::query()->whereIn('department_id', $deptFilter)->whereDate('incident_date', '>=', $windowStart)->whereDate('incident_date', '<=', $windowEnd)->get(['department_id', 'severity', 'status', 'incident_date']),
            'survey_stats' => $this->dimensionCalculator->loadSurveyStatsByDepartment($deptFilter, $monthsList, false),
            'compensations' => Compensation::query()->whereIn('employee_id', $empFilter)->whereIn('period_month', $monthsList)->where('is_complete', true)->get(['employee_id', 'period_month']),
            'trained_emp_ids' => TrainingParticipation::query()->whereIn('employee_id', $empFilter)->whereIn('status', ['enrolled', 'completed'])->distinct('employee_id')->pluck('employee_id')->all(),
            'competencies' => EmployeeCompetency::query()->whereIn('employee_id', $empFilter)->get(['employee_id', 'current_level', 'target_level']),
        ];
    }
}
