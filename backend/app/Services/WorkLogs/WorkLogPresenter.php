<?php

namespace App\Services\WorkLogs;

use App\Models\Employee;
use App\Models\TaskAssignment;
use App\Models\WorkLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class WorkLogPresenter
{
    /**
     * Annotate work logs with per-employee daily totals and limits, returning overtime day count.
     *
     * @param  Collection<int, WorkLog>  $workLogs
     * @param  Collection<int, WorkLog>  $summaryLogs
     */
    public function annotateDailyTotals(Collection $workLogs, Collection $summaryLogs): int
    {
        $dailyTotals = [];
        $overtimeDaysCount = 0;

        foreach ($summaryLogs->groupBy(fn (WorkLog $log) => $this->dailyGroupKey($log)) as $key => $group) {
            $sumHours = round((float) $group->sum('hours_spent'), 2);
            $workDays = (int) (data_get($group->first(), 'employee.employmentType.work_days_per_week') ?? 5);
            $dailyLimit = $workDays >= 6 ? 7.0 : 8.0;
            $dailyTotals[$key] = ['total_hours' => $sumHours, 'limit_hours' => $dailyLimit];
            if ($sumHours > $dailyLimit) {
                $overtimeDaysCount++;
            }
        }

        $workLogs->each(function (WorkLog $log) use ($dailyTotals): void {
            $key = $this->dailyGroupKey($log);
            $info = $dailyTotals[$key] ?? ['total_hours' => (float) $log->getAttribute('hours_spent'), 'limit_hours' => 8.0];
            $log->setAttribute('daily_total_hours', $info['total_hours']);
            $log->setAttribute('daily_limit_hours', $info['limit_hours']);
        });

        return $overtimeDaysCount;
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    public function formatAssignments(Builder $assignmentBase): Collection
    {
        return $assignmentBase
            ->orderByRaw("CASE status WHEN 'in_progress' THEN 1 WHEN 'assigned' THEN 2 ELSE 3 END")
            ->orderBy('deadline')
            ->get()
            ->map(fn (TaskAssignment $assignment) => $this->formatSingleAssignment($assignment))
            ->values();
    }

    /**
     * @param  Collection<int, WorkLog>  $summaryLogs
     * @param  Collection<int, TaskAssignment>  $summaryAssignments
     * @return array<string, mixed>
     */
    public function buildSummary(Collection $summaryLogs, Collection $summaryAssignments, int $overtimeDaysCount): array
    {
        $weekStart = now()->startOfWeek()->toDateString();
        $weekEnd = now()->endOfWeek()->toDateString();
        $currentWeekHours = round((float) $summaryLogs->filter(function (WorkLog $log) use ($weekStart, $weekEnd): bool {
            $date = $this->formatWorkDate($log);

            return $date >= $weekStart && $date <= $weekEnd;
        })->sum('hours_spent'), 2);

        $estimated = round((float) $summaryAssignments->sum(fn (TaskAssignment $item) => (float) (data_get($item, 'task.estimated_hours') ?? 0)), 2);
        $actual = round((float) $summaryAssignments->sum(fn (TaskAssignment $item) => (float) ($item->getAttribute('actual_hours_sum') ?? 0)), 2);

        return [
            'total_logs' => $summaryLogs->count(),
            'total_hours_spent' => round((float) $summaryLogs->sum('hours_spent'), 2),
            'current_week_hours' => $currentWeekHours,
            'total_estimated_hours' => $estimated,
            'total_linked_actual_hours' => $actual,
            'overall_realization_rate' => $estimated > 0 ? round(($actual / $estimated) * 100, 1) : 0.0,
            'overtime_days_count' => $overtimeDaysCount,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function mapEmployeeOption(Employee $employee): array
    {
        return $employee->only(['id', 'employee_code', 'full_name', 'department_id']);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatSingleAssignment(TaskAssignment $assignment): array
    {
        $attrs = $assignment->only([
            'id', 'task_id', 'employee_id', 'status', 'work_logs_count', 'actual_hours_sum',
        ]);
        $estimated = round((float) (data_get($assignment, 'task.estimated_hours') ?? 0), 2);
        $actual = round((float) ($attrs['actual_hours_sum'] ?? 0), 2);
        $deadline = $assignment->getAttribute('deadline');

        return [
            'id' => $attrs['id'],
            'task_id' => $attrs['task_id'],
            'employee_id' => $attrs['employee_id'],
            'assigned_date' => $assignment->getAttribute('assigned_at')?->toDateString(),
            'deadline' => $deadline?->format('Y-m-d'),
            'status' => $attrs['status'],
            'work_logs_count' => (int) ($attrs['work_logs_count'] ?? 0),
            'estimated_hours' => $estimated,
            'actual_hours' => $actual,
            'variance_hours' => round($actual - $estimated, 2),
            'realization_rate' => $estimated > 0 ? round(($actual / $estimated) * 100, 1) : 0.0,
            'task' => $assignment->getRelationValue('task'),
            'employee' => $assignment->getRelationValue('employee'),
        ];
    }

    private function dailyGroupKey(WorkLog $log): string
    {
        return $log->getAttribute('employee_id').'|'.$this->formatWorkDate($log);
    }

    private function formatWorkDate(WorkLog $log): string
    {
        return $log->getAttribute('work_date')->format('Y-m-d');
    }
}
