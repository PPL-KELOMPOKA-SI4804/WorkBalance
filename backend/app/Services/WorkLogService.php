<?php

namespace App\Services;

use App\Models\Department;
use App\Models\Employee;
use App\Models\TaskAssignment;
use App\Models\UserAccount;
use App\Models\WorkLog;
use App\Services\Concerns\AppliesServiceListQueries;
use App\Services\WorkLogs\WorkLogPresenter;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class WorkLogService
{
    use AppliesServiceListQueries;

    private const RELATIONS = [
        'employee.department',
        'employee.position',
        'employee.employmentType',
        'taskAssignment.task.department',
    ];

    private readonly WorkLogPresenter $presenter;

    public function __construct(?WorkLogPresenter $presenter = null)
    {
        $this->presenter = $presenter ?? new WorkLogPresenter;
    }

    /**
     * Retrieve filtered work logs, estimation vs realization comparison per assignment,
     * and summary metrics scoped by actor role.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $builders = [
            'logs' => WorkLog::query()->with(self::RELATIONS),
            'summary_logs' => WorkLog::query(),
            'assignments' => TaskAssignment::query()
                ->with(['task.department', 'employee.department', 'employee.position'])
                ->withCount('workLogs')
                ->withSum('workLogs as actual_hours_sum', 'hours_spent'),
            'summary_assignments' => TaskAssignment::query()
                ->with('task:id,estimated_hours')
                ->withSum('workLogs as actual_hours_sum', 'hours_spent'),
        ];

        $this->applyRoleAndDepartmentScope($actor, $filters, $builders);
        $this->applyWorkLogFilters($builders['logs'], $filters);

        $workLogs = $builders['logs']->orderByDesc('work_date')->orderByDesc('id')->get();
        $summaryLogs = $builders['summary_logs']->with('employee.employmentType')->get(['id', 'employee_id', 'work_date', 'hours_spent']);
        $overtimeDaysCount = $this->presenter->annotateDailyTotals($workLogs, $summaryLogs);

        return [
            'work_logs' => $workLogs,
            'assignments' => $this->presenter->formatAssignments($builders['assignments']),
            'departments' => Department::query()->select(['id', 'code', 'name'])->orderBy('name')->get(),
            'employees' => $this->resolveFilterEmployees($actor),
            'summary' => $this->presenter->buildSummary($summaryLogs, $builders['summary_assignments']->get(), $overtimeDaysCount),
        ];
    }

    /**
     * Find a single work log with ownership isolation for employees.
     */
    public function find(WorkLog $workLog, UserAccount $actor): WorkLog
    {
        $this->assertEmployeeRecordOwnership($actor, $workLog->employee_id, 'Anda hanya dapat mengakses catatan work log milik Anda sendiri.');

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
            $this->guardDailyHoursLimit([
                'employee_id' => $employee->id,
                'work_date' => $workDate,
                'new_hours' => $hoursSpent,
            ]);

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
        $this->assertEmployeeRecordOwnership($actor, $workLog->employee_id, 'Anda tidak memiliki akses untuk mengubah work log milik pegawai lain.');

        $employee = $workLog->employee;
        if (! $employee || $employee->status !== 'active') {
            throw new ConflictHttpException('Hanya pegawai aktif yang dapat memperbarui catatan work log.');
        }

        $assignment = $this->resolveAssignmentForUpdate([
            'work_log' => $workLog,
            'data' => $data,
            'employee' => $employee,
            'actor' => $actor,
        ]);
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
            $this->guardDailyHoursLimit([
                'employee_id' => $employee->id,
                'work_date' => $targetDate,
                'new_hours' => $targetHours,
                'ignore_id' => $workLog->id,
            ]);

            $fields = $this->collectUpdateFields([
                'data' => $data,
                'assignment' => $assignment,
                'target_date' => $targetDate,
                'target_hours' => $targetHours,
            ]);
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
        $this->assertEmployeeRecordOwnership($actor, $workLog->employee_id, 'Anda tidak memiliki akses untuk menghapus work log milik pegawai lain.');

        DB::transaction(fn () => $workLog->delete());
    }

    /**
     * @param  array<string, mixed>  $filters
     * @param  array<string, Builder>  $builders
     */
    private function applyRoleAndDepartmentScope(UserAccount $actor, array $filters, array $builders): void
    {
        if ($actor->role === 'employee') {
            $employeeId = $actor->employee?->id ?? 0;
            foreach ($builders as $builder) {
                $builder->where('employee_id', $employeeId);
            }

            return;
        }

        if (! empty($filters['employee_id'])) {
            $targetId = (int) $filters['employee_id'];
            $builders['logs']->where('employee_id', $targetId);
            $builders['assignments']->where('employee_id', $targetId);
        }

        if (! empty($filters['department_id'])) {
            $deptId = (int) $filters['department_id'];
            $builders['logs']->where(function (Builder $q) use ($deptId): void {
                $q->whereHas('employee', fn (Builder $eq) => $eq->where('department_id', $deptId))
                    ->orWhereHas('taskAssignment.task', fn (Builder $tq) => $tq->where('department_id', $deptId));
            });
            $builders['assignments']->where(function (Builder $q) use ($deptId): void {
                $q->whereHas('employee', fn (Builder $eq) => $eq->where('department_id', $deptId))
                    ->orWhereHas('task', fn (Builder $tq) => $tq->where('department_id', $deptId));
            });
        }
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function applyWorkLogFilters(Builder $query, array $filters): void
    {
        $like = $this->likeOperator($query);

        $this->applyDirectColumnsSearch($query, $filters['search'] ?? null, ['activity_description'], function (Builder $q, string $search) use ($like): void {
            $q->orWhereHas('taskAssignment.task', fn (Builder $tq) => $tq->where('title', $like, "%{$search}%"))
                ->orWhereHas('employee', fn (Builder $eq) => $eq->where('full_name', $like, "%{$search}%")->orWhere('employee_code', $like, "%{$search}%"))
                ->orWhereHas('employee.department', fn (Builder $dq) => $dq->where('name', $like, "%{$search}%")->orWhere('code', $like, "%{$search}%"));
        });

        if (! empty($filters['task_assignment_id'])) {
            $query->where('task_assignment_id', (int) $filters['task_assignment_id']);
        }
        $this->applyDateRangeFilters($query, $filters, 'work_date');
    }

    /**
     * @return Collection<int, mixed>
     */
    private function resolveFilterEmployees(UserAccount $actor): Collection
    {
        if ($actor->role === 'employee') {
            $employee = $actor->employee;

            return $employee ? collect([$this->presenter->mapEmployeeOption($employee)]) : collect();
        }

        return Employee::query()
            ->where('status', 'active')
            ->select(['id', 'employee_code', 'full_name', 'department_id'])
            ->orderBy('full_name')
            ->get();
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
     * @param  array{work_log: WorkLog, data: array<string, mixed>, employee: Employee, actor: UserAccount}  $context
     */
    private function resolveAssignmentForUpdate(array $context): ?TaskAssignment
    {
        $data = $context['data'];
        if (array_key_exists('task_assignment_id', $data)) {
            if ($data['task_assignment_id'] === null) {
                return null;
            }
            $assignment = TaskAssignment::with('task')->findOrFail((int) $data['task_assignment_id']);
            $this->guardAssignmentOwnershipAndStatus($assignment, $context['employee'], $context['actor']);

            return $assignment;
        }

        $workLog = $context['work_log'];

        return $workLog->task_assignment_id !== null
            ? TaskAssignment::with('task')->find($workLog->task_assignment_id)
            : null;
    }

    /**
     * @param  array{data: array<string, mixed>, assignment: ?TaskAssignment, target_date: string, target_hours: float}  $context
     * @return array<string, mixed>
     */
    private function collectUpdateFields(array $context): array
    {
        $data = $context['data'];
        $fields = [];
        if (array_key_exists('task_assignment_id', $data)) {
            $fields['task_assignment_id'] = $context['assignment']?->id;
        }
        if (array_key_exists('work_date', $data)) {
            $fields['work_date'] = $context['target_date'];
        }
        if (array_key_exists('hours_spent', $data)) {
            $fields['hours_spent'] = $context['target_hours'];
        }
        if (array_key_exists('activity_description', $data)) {
            $fields['activity_description'] = trim((string) $data['activity_description']);
        }

        return $fields;
    }

    private function activateAssignmentIfAssigned(?TaskAssignment $assignment): void
    {
        if ($assignment && $assignment->getAttribute('status') === 'assigned') {
            $assignment->update(['status' => 'in_progress']);
            $task = $assignment->getRelationValue('task');
            if ($task && $task->getAttribute('status') === 'open') {
                $task->update(['status' => 'in_progress']);
            }
        }
    }

    private function guardAssignmentOwnershipAndStatus(TaskAssignment $assignment, Employee $employee, UserAccount $actor): void
    {
        if ((int) $assignment->getAttribute('employee_id') !== (int) $employee->getKey()) {
            if ($actor->role === 'employee') {
                throw new AccessDeniedHttpException('Anda hanya dapat mencatat work log pada penugasan milik Anda sendiri.');
            }
            throw new ConflictHttpException('Penugasan tugas tidak sesuai dengan pegawai yang dipilih.');
        }

        if (data_get($assignment, 'task.status') === 'cancelled') {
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
        $assignedAt = $assignment->getAttribute('assigned_at');
        if ($assignedAt === null) {
            return;
        }

        $assignedDate = $assignedAt->toDateString();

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
     *
     * @param  array{employee_id: int, work_date: string, new_hours: float, ignore_id?: int|null}  $params
     */
    private function guardDailyHoursLimit(array $params): void
    {
        Employee::query()->whereKey($params['employee_id'])->lockForUpdate()->first();

        $query = WorkLog::query()
            ->where('employee_id', $params['employee_id'])
            ->whereDate('work_date', $params['work_date']);
        if (! empty($params['ignore_id'])) {
            $query->where('id', '!=', $params['ignore_id']);
        }
        if (round((float) $query->sum('hours_spent') + $params['new_hours'], 2) > 24.0) {
            throw new ConflictHttpException('Total jam kerja aktual pada tanggal tersebut melebihi batas 24 jam per hari.');
        }
    }
}
