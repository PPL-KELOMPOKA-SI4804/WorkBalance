<?php

namespace App\Services;

use App\Models\Department;
use App\Models\Employee;
use App\Models\TaskAssignment;
use App\Models\UserAccount;
use App\Models\WorkLog;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class WorkLogService
{
    private const RELATIONS = [
        'employee.department',
        'employee.position',
        'employee.employmentType',
        'taskAssignment.task.department',
    ];

    /**
     * Retrieve filtered work logs, estimation vs realization comparison per assignment,
     * and summary metrics scoped by actor role.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $query = WorkLog::query()->with(self::RELATIONS);
        $summaryBase = WorkLog::query();
        $assignmentBase = TaskAssignment::query()
            ->with(['task.department', 'employee.department', 'employee.position'])
            ->withCount('workLogs')
            ->withSum('workLogs as actual_hours_sum', 'hours_spent');
        $summaryAssignmentBase = TaskAssignment::query()
            ->with('task:id,estimated_hours')
            ->withSum('workLogs as actual_hours_sum', 'hours_spent');

        $this->applyRoleAndDepartmentScope($actor, $filters, $query, $summaryBase, $assignmentBase, $summaryAssignmentBase);
        $this->applyWorkLogFilters($query, $filters);

        $workLogs = $query->orderByDesc('work_date')->orderByDesc('id')->get();
        $summaryLogs = $summaryBase->with('employee.employmentType')->get(['id', 'employee_id', 'work_date', 'hours_spent']);
        $overtimeDaysCount = $this->annotateDailyTotals($workLogs, $summaryLogs);

        return [
            'work_logs' => $workLogs,
            'assignments' => $this->formatAssignments($assignmentBase),
            'departments' => Department::query()->select(['id', 'code', 'name'])->orderBy('name')->get(),
            'employees' => $this->resolveFilterEmployees($actor),
            'summary' => $this->buildSummary($summaryLogs, $summaryAssignmentBase->get(), $overtimeDaysCount),
        ];
    }

    /**
     * Find a single work log with ownership isolation for employees.
     */
    public function find(WorkLog $workLog, UserAccount $actor): WorkLog
    {
        $this->assertOwnership($workLog, $actor, 'Anda hanya dapat mengakses catatan work log milik Anda sendiri.');

        return $workLog->load(self::RELATIONS);
    }

    /**
     * Record a new work log entry inside a transaction with domain checks.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, UserAccount $actor): WorkLog
    {
        $employee = $actor->role === 'admin' && ! empty($data['employee_id'])
            ? Employee::findOrFail((int) $data['employee_id'])
            : $actor->employee;

        if (! $employee || $employee->status !== 'active') {
            throw new ConflictHttpException('Hanya pegawai aktif yang terhubung dengan profil pegawai yang dapat mencatat work log.');
        }

        $assignment = $this->resolveAssignmentForWrite($data, $employee, $actor);
        $workDate = Carbon::parse((string) $data['work_date'])->toDateString();
        $hoursSpent = round((float) $data['hours_spent'], 2);

        if ($assignment) {
            $this->guardWorkDateNotBeforeAssignment($assignment, $workDate);
        }

        $workLog = DB::transaction(function () use ($data, $employee, $assignment, $workDate, $hoursSpent): WorkLog {
            $this->guardDailyHoursLimit($employee->id, $workDate, $hoursSpent);

            $created = WorkLog::create([
                'employee_id' => $employee->id,
                'task_assignment_id' => $assignment?->id,
                'work_date' => $workDate,
                'hours_spent' => $hoursSpent,
                'activity_description' => trim((string) $data['activity_description']),
            ]);
            $this->activateAssignmentIfAssigned($assignment);

            return $created;
        });

        return $workLog->load(self::RELATIONS);
    }

    /**
     * Update an existing work log entry inside a transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(WorkLog $workLog, array $data, UserAccount $actor): WorkLog
    {
        $this->assertOwnership($workLog, $actor, 'Anda tidak memiliki akses untuk mengubah work log milik pegawai lain.');

        $employee = $workLog->employee;
        if (! $employee || $employee->status !== 'active') {
            throw new ConflictHttpException('Hanya pegawai aktif yang dapat memperbarui catatan work log.');
        }

        $assignment = $this->resolveAssignmentForUpdate($workLog, $data, $employee, $actor);
        $targetDate = array_key_exists('work_date', $data)
            ? Carbon::parse((string) $data['work_date'])->toDateString()
            : $workLog->work_date->format('Y-m-d');
        $targetHours = array_key_exists('hours_spent', $data)
            ? round((float) $data['hours_spent'], 2)
            : round((float) $workLog->hours_spent, 2);

        if ($assignment && (array_key_exists('work_date', $data) || array_key_exists('task_assignment_id', $data))) {
            $this->guardWorkDateNotBeforeAssignment($assignment, $targetDate);
        }

        DB::transaction(function () use ($workLog, $employee, $data, $assignment, $targetDate, $targetHours): void {
            $this->guardDailyHoursLimit($employee->id, $targetDate, $targetHours, $workLog->id);

            $fields = $this->collectUpdateFields($data, $assignment, $targetDate, $targetHours);
            if ($fields !== []) {
                $workLog->update($fields);
            }
            $this->activateAssignmentIfAssigned($assignment);
        });

        return $workLog->fresh(self::RELATIONS);
    }

    /**
     * Delete a work log entry inside a transaction with ownership guard.
     */
    public function delete(WorkLog $workLog, UserAccount $actor): void
    {
        $this->assertOwnership($workLog, $actor, 'Anda tidak memiliki akses untuk menghapus work log milik pegawai lain.');

        DB::transaction(fn () => $workLog->delete());
    }

    private function assertOwnership(WorkLog $workLog, UserAccount $actor, string $message): void
    {
        if ($actor->role === 'employee' && $workLog->employee_id !== ($actor->employee?->id ?? 0)) {
            throw new AccessDeniedHttpException($message);
        }
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function applyRoleAndDepartmentScope(
        UserAccount $actor,
        array $filters,
        Builder $query,
        Builder $summaryBase,
        Builder $assignmentBase,
        Builder $summaryAssignmentBase
    ): void {
        if ($actor->role === 'employee') {
            $employeeId = $actor->employee?->id ?? 0;
            foreach ([$query, $summaryBase, $assignmentBase, $summaryAssignmentBase] as $builder) {
                $builder->where('employee_id', $employeeId);
            }

            return;
        }

        if (! empty($filters['employee_id'])) {
            $targetId = (int) $filters['employee_id'];
            $query->where('employee_id', $targetId);
            $assignmentBase->where('employee_id', $targetId);
        }

        if (! empty($filters['department_id'])) {
            $deptId = (int) $filters['department_id'];
            $query->where(function ($q) use ($deptId) {
                $q->whereHas('employee', fn ($eq) => $eq->where('department_id', $deptId))
                    ->orWhereHas('taskAssignment.task', fn ($tq) => $tq->where('department_id', $deptId));
            });
            $assignmentBase->where(function ($q) use ($deptId) {
                $q->whereHas('employee', fn ($eq) => $eq->where('department_id', $deptId))
                    ->orWhereHas('task', fn ($tq) => $tq->where('department_id', $deptId));
            });
        }
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function applyWorkLogFilters(Builder $query, array $filters): void
    {
        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $query->where(function ($q) use ($search) {
                $q->where('activity_description', 'like', "%{$search}%")
                    ->orWhereHas('taskAssignment.task', fn ($tq) => $tq->where('title', 'like', "%{$search}%"))
                    ->orWhereHas('employee', fn ($eq) => $eq->where('full_name', 'like', "%{$search}%")->orWhere('employee_code', 'like', "%{$search}%"))
                    ->orWhereHas('employee.department', fn ($dq) => $dq->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"));
            });
        }

        if (! empty($filters['task_assignment_id'])) {
            $query->where('task_assignment_id', (int) $filters['task_assignment_id']);
        }
        if (! empty($filters['date_from'])) {
            $query->whereDate('work_date', '>=', trim((string) $filters['date_from']));
        }
        if (! empty($filters['date_to'])) {
            $query->whereDate('work_date', '<=', trim((string) $filters['date_to']));
        }
    }

    /**
     * @param  Collection<int, WorkLog>  $workLogs
     * @param  Collection<int, WorkLog>  $summaryLogs
     */
    private function annotateDailyTotals(Collection $workLogs, Collection $summaryLogs): int
    {
        $dailyTotals = [];
        $overtimeDaysCount = 0;

        foreach ($summaryLogs->groupBy(fn (WorkLog $log) => $log->employee_id.'|'.$log->work_date->format('Y-m-d')) as $key => $group) {
            $sumHours = round((float) $group->sum('hours_spent'), 2);
            $workDays = (int) ($group->first()->employee?->employmentType?->work_days_per_week ?? 5);
            $dailyLimit = $workDays >= 6 ? 7.0 : 8.0;
            $dailyTotals[$key] = ['total_hours' => $sumHours, 'limit_hours' => $dailyLimit];
            if ($sumHours > $dailyLimit) {
                $overtimeDaysCount++;
            }
        }

        $workLogs->each(function (WorkLog $log) use ($dailyTotals): void {
            $key = $log->employee_id.'|'.$log->work_date->format('Y-m-d');
            $info = $dailyTotals[$key] ?? ['total_hours' => (float) $log->hours_spent, 'limit_hours' => 8.0];
            $log->setAttribute('daily_total_hours', $info['total_hours']);
            $log->setAttribute('daily_limit_hours', $info['limit_hours']);
        });

        return $overtimeDaysCount;
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    private function formatAssignments(Builder $assignmentBase): Collection
    {
        return $assignmentBase
            ->orderByRaw("CASE status WHEN 'in_progress' THEN 1 WHEN 'assigned' THEN 2 ELSE 3 END")
            ->orderBy('deadline')
            ->get()
            ->map(fn (TaskAssignment $assignment) => $this->formatSingleAssignment($assignment))
            ->values();
    }

    /**
     * @return array<string, mixed>
     */
    private function formatSingleAssignment(TaskAssignment $assignment): array
    {
        $estimated = round((float) ($assignment->task?->estimated_hours ?? 0), 2);
        $actual = round((float) ($assignment->actual_hours_sum ?? 0), 2);

        return [
            'id' => $assignment->id,
            'task_id' => $assignment->task_id,
            'employee_id' => $assignment->employee_id,
            'assigned_date' => $assignment->assigned_at?->toDateString(),
            'deadline' => $assignment->deadline?->format('Y-m-d'),
            'status' => $assignment->status,
            'work_logs_count' => (int) ($assignment->work_logs_count ?? 0),
            'estimated_hours' => $estimated,
            'actual_hours' => $actual,
            'variance_hours' => round($actual - $estimated, 2),
            'realization_rate' => $estimated > 0 ? round(($actual / $estimated) * 100, 1) : 0.0,
            'task' => $assignment->task,
            'employee' => $assignment->employee,
        ];
    }

    /**
     * @param  Collection<int, WorkLog>  $summaryLogs
     * @param  Collection<int, TaskAssignment>  $summaryAssignments
     * @return array<string, mixed>
     */
    private function buildSummary(Collection $summaryLogs, Collection $summaryAssignments, int $overtimeDaysCount): array
    {
        $weekStart = now()->startOfWeek()->toDateString();
        $weekEnd = now()->endOfWeek()->toDateString();
        $currentWeekHours = round((float) $summaryLogs->filter(function (WorkLog $log) use ($weekStart, $weekEnd): bool {
            $date = $log->work_date->format('Y-m-d');

            return $date >= $weekStart && $date <= $weekEnd;
        })->sum('hours_spent'), 2);

        $estimated = round((float) $summaryAssignments->sum(fn (TaskAssignment $item) => (float) ($item->task?->estimated_hours ?? 0)), 2);
        $actual = round((float) $summaryAssignments->sum(fn (TaskAssignment $item) => (float) ($item->actual_hours_sum ?? 0)), 2);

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
     * @return Collection<int, mixed>
     */
    private function resolveFilterEmployees(UserAccount $actor): Collection
    {
        if ($actor->role === 'employee') {
            $employee = $actor->employee;

            return $employee ? collect([$this->mapEmployeeOption($employee)]) : collect();
        }

        return Employee::query()
            ->where('status', 'active')
            ->select(['id', 'employee_code', 'full_name', 'department_id'])
            ->orderBy('full_name')
            ->get();
    }

    /**
     * @return array<string, mixed>
     */
    private function mapEmployeeOption(Employee $employee): array
    {
        return [
            'id' => $employee->id,
            'employee_code' => $employee->employee_code,
            'full_name' => $employee->full_name,
            'department_id' => $employee->department_id,
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function resolveAssignmentForWrite(array $data, Employee $employee, UserAccount $actor): ?TaskAssignment
    {
        if (empty($data['task_assignment_id'])) {
            return null;
        }
        $assignment = TaskAssignment::with('task')->findOrFail((int) $data['task_assignment_id']);
        $this->guardAssignmentOwnershipAndStatus($assignment, $employee, $actor);

        return $assignment;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function resolveAssignmentForUpdate(WorkLog $workLog, array $data, Employee $employee, UserAccount $actor): ?TaskAssignment
    {
        if (array_key_exists('task_assignment_id', $data)) {
            if ($data['task_assignment_id'] === null) {
                return null;
            }
            $assignment = TaskAssignment::with('task')->findOrFail((int) $data['task_assignment_id']);
            $this->guardAssignmentOwnershipAndStatus($assignment, $employee, $actor);

            return $assignment;
        }

        return $workLog->task_assignment_id !== null
            ? TaskAssignment::with('task')->find($workLog->task_assignment_id)
            : null;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function collectUpdateFields(array $data, ?TaskAssignment $assignment, string $targetDate, float $targetHours): array
    {
        $fields = [];
        if (array_key_exists('task_assignment_id', $data)) {
            $fields['task_assignment_id'] = $assignment?->id;
        }
        if (array_key_exists('work_date', $data)) {
            $fields['work_date'] = $targetDate;
        }
        if (array_key_exists('hours_spent', $data)) {
            $fields['hours_spent'] = $targetHours;
        }
        if (array_key_exists('activity_description', $data)) {
            $fields['activity_description'] = trim((string) $data['activity_description']);
        }

        return $fields;
    }

    private function activateAssignmentIfAssigned(?TaskAssignment $assignment): void
    {
        if ($assignment && $assignment->status === 'assigned') {
            $assignment->update(['status' => 'in_progress']);
            if ($assignment->task && $assignment->task->status === 'open') {
                $assignment->task->update(['status' => 'in_progress']);
            }
        }
    }

    private function guardAssignmentOwnershipAndStatus(TaskAssignment $assignment, Employee $employee, UserAccount $actor): void
    {
        if ($assignment->employee_id !== $employee->id) {
            if ($actor->role === 'employee') {
                throw new AccessDeniedHttpException('Anda hanya dapat mencatat work log pada penugasan milik Anda sendiri.');
            }
            throw new ConflictHttpException('Penugasan tugas tidak sesuai dengan pegawai yang dipilih.');
        }

        if ($assignment->task && $assignment->task->status === 'cancelled') {
            throw new ConflictHttpException('Tidak dapat mencatat work log pada tugas yang berstatus dibatalkan.');
        }
    }

    /**
     * Reject a work log dated before the assignment was given to the employee.
     *
     * Compared by date only: assigned_at is a datetime, so work logged later on
     * the same day the task was assigned is still allowed.
     */
    private function guardWorkDateNotBeforeAssignment(TaskAssignment $assignment, string $workDate): void
    {
        if ($assignment->assigned_at === null) {
            return;
        }

        $assignedDate = $assignment->assigned_at->toDateString();

        if ($workDate < $assignedDate) {
            throw new ConflictHttpException(
                'Tanggal kerja tidak boleh lebih awal dari tanggal penugasan ('.$assignedDate.').'
            );
        }
    }

    /**
     * Reject the entry when the employee's total logged hours on a date would exceed 24.
     *
     * Must run inside the write transaction: the employee row is locked so two
     * concurrent submissions for the same employee cannot both pass the check.
     */
    private function guardDailyHoursLimit(int $employeeId, string $workDate, float $newHours, ?int $ignoreWorkLogId = null): void
    {
        Employee::query()->whereKey($employeeId)->lockForUpdate()->first();

        $query = WorkLog::query()->where('employee_id', $employeeId)->whereDate('work_date', $workDate);
        if ($ignoreWorkLogId !== null) {
            $query->where('id', '!=', $ignoreWorkLogId);
        }
        if (round((float) $query->sum('hours_spent') + $newHours, 2) > 24.0) {
            throw new ConflictHttpException('Total jam kerja aktual pada tanggal tersebut melebihi batas 24 jam per hari.');
        }
    }
}
