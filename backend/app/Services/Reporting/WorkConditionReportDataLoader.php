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
use App\Models\WorkloadRisk;
use App\Models\WorkLog;
use App\Models\WorkplaceIssue;
use App\Services\DecentWork\DecentWorkDimensionCalculator;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class WorkConditionReportDataLoader
{
    public function __construct(
        private readonly DecentWorkDimensionCalculator $dimensionCalculator,
    ) {}

    /**
     * Load all period- and department-scoped datasets required to build a work condition report.
     *
     * @return array<string, mixed>
     */
    public function load(string $periodMonth, ?int $departmentId): array
    {
        $monthStart = Carbon::createFromFormat('!Y-m', $periodMonth)->startOfMonth()->toDateString();
        $monthEnd = Carbon::createFromFormat('!Y-m', $periodMonth)->endOfMonth()->toDateString();

        $allDepartments = Department::query()
            ->withCount(['employees as active_employees_count' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('name')->get();
        $scopedDepartments = $departmentId !== null
            ? $allDepartments->where('id', $departmentId)->values()
            : $allDepartments->values();
        $deptIds = $scopedDepartments->pluck('id')->all();

        $scopedEmployees = Employee::query()->where('status', 'active')
            ->when($deptIds !== [], fn ($q) => $q->whereIn('department_id', $deptIds), fn ($q) => $q->whereRaw('1 = 0'))
            ->with(['department:id,code,name', 'position:id,title,level'])->orderBy('full_name')->get();
        $empIds = $scopedEmployees->pluck('id')->all();
        $empFilter = $empIds ?: [0];
        $deptFilter = $deptIds ?: [0];

        return [
            'all_departments' => $allDepartments,
            'scoped_departments' => $scopedDepartments,
            'scoped_employees' => $scopedEmployees,
            'scoped_emp_ids' => $empIds,
            'employees_by_dept' => $scopedEmployees->groupBy('department_id'),
            'persisted_dw_by_dept' => DecentWorkScore::query()->whereIn('department_id', $deptFilter)->where('period_month', $periodMonth)->get()->keyBy('department_id'),
            'latest_risk_by_emp' => $this->loadLatestRisks($empFilter, $periodMonth),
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
     * @param  array<int, int>  $empFilter
     * @return Collection<int, WorkloadRisk>
     */
    private function loadLatestRisks(array $empFilter, string $periodMonth): Collection
    {
        return WorkloadRisk::query()
            ->whereIn('employee_id', $empFilter)
            ->where('period_month', $periodMonth)
            ->get()
            ->groupBy('employee_id')
            ->map(fn (Collection $rows) => $rows->sortByDesc('period_week')->first())
            ->filter();
    }
}
