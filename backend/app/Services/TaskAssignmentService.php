<?php

namespace App\Services;

use App\Models\Employee;
use App\Models\Task;
use App\Models\TaskAssignment;
use App\Models\UserAccount;
use App\Services\Concerns\AppliesServiceListQueries;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class TaskAssignmentService
{
    use AppliesServiceListQueries;

    /**
     * Retrieve filtered task assignments and summary workload metrics scoped by actor role.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $soonBoundary = now()->addDays(7)->toDateString();
        $query = TaskAssignment::query()
            ->with(['task.department', 'employee.department', 'employee.position', 'assigner.position'])
            ->withCount('workLogs');
        $summaryBase = TaskAssignment::query();

        $this->applyEmployeeRoleScope($query, $actor, $filters, ['summary_base' => $summaryBase]);
        $this->applyListFilters($query, $filters, $soonBoundary);

        $assignments = $query
            ->orderByRaw("CASE status WHEN 'in_progress' THEN 1 WHEN 'assigned' THEN 2 ELSE 3 END")
            ->orderBy('deadline')->orderByDesc('id')->get();

        return [
            'assignments' => $assignments,
            'summary' => $this->buildSummary($summaryBase, $soonBoundary),
        ];
    }

    /**
     * Load complete details of a task assignment with ownership guard for employees.
     */
    public function find(TaskAssignment $assignment, UserAccount $actor): TaskAssignment
    {
        $this->assertEmployeeRecordOwnership($actor, $assignment->employee_id, 'Anda tidak memiliki izin untuk melihat penugasan pegawai lain.');

        return $assignment
            ->load(['task.department', 'employee.department', 'employee.position', 'employee.employmentType', 'assigner.position', 'workLogs'])
            ->loadCount('workLogs');
    }

    /**
     * Create a new task assignment inside a transaction with domain integrity checks.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, UserAccount $actor): TaskAssignment
    {
        return DB::transaction(function () use ($data, $actor): TaskAssignment {
            $assignedBy = ! empty($data['assigned_by']) ? (int) $data['assigned_by'] : $actor->employee?->id;
            if (! $assignedBy) {
                throw new ConflictHttpException('Akun pengguna belum terhubung dengan profil pegawai sehingga tidak dapat menetapkan penugasan.');
            }

            $task = Task::findOrFail((int) $data['task_id']);
            $employee = Employee::findOrFail((int) $data['employee_id']);
            $this->guardAssignmentTargets($task, $employee);

            $assignedAt = ! empty($data['assigned_at']) ? Carbon::parse((string) $data['assigned_at']) : now();
            $this->guardDeadlineNotBeforeAssignment($assignedAt, (string) $data['deadline']);

            $status = $data['status'] ?? 'assigned';
            $assignment = TaskAssignment::create([
                'task_id' => $task->id,
                'employee_id' => $employee->id,
                'assigned_by' => $assignedBy,
                'assigned_at' => $assignedAt,
                'deadline' => $data['deadline'],
                'status' => $status,
            ]);

            if ($status === 'in_progress' && $task->status === 'open') {
                $task->update(['status' => 'in_progress']);
            }

            return $assignment->load(['task.department', 'employee.department', 'employee.position', 'assigner.position'])->loadCount('workLogs');
        });
    }

    /**
     * Update an existing task assignment inside a transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(TaskAssignment $assignment, array $data): TaskAssignment
    {
        return DB::transaction(function () use ($assignment, $data): TaskAssignment {
            $newTaskId = array_key_exists('task_id', $data) ? (int) $data['task_id'] : $assignment->task_id;
            $newEmployeeId = array_key_exists('employee_id', $data) ? (int) $data['employee_id'] : $assignment->employee_id;

            if ($newTaskId !== $assignment->task_id || $newEmployeeId !== $assignment->employee_id) {
                if ($assignment->workLogs()->exists()) {
                    throw new ConflictHttpException('Pegawai atau tugas pada penugasan tidak dapat diubah karena sudah memiliki riwayat work log.');
                }

                $this->guardAssignmentTargets(Task::findOrFail($newTaskId), Employee::findOrFail($newEmployeeId), $assignment->id);
            }

            if (array_key_exists('deadline', $data) || ! empty($data['assigned_at'])) {
                $this->guardDeadlineNotBeforeAssignment(
                    ! empty($data['assigned_at']) ? Carbon::parse((string) $data['assigned_at']) : $assignment->assigned_at,
                    (string) ($data['deadline'] ?? $assignment->deadline?->format('Y-m-d'))
                );
            }

            $fields = $this->collectUpdateFields($data, $newTaskId, $newEmployeeId);
            if ($fields !== []) {
                $assignment->update($fields);
            }

            $parentTask = $assignment->task()->first();
            if ($assignment->status === 'in_progress' && $parentTask && $parentTask->status === 'open') {
                $parentTask->update(['status' => 'in_progress']);
            }

            return $assignment->fresh(['task.department', 'employee.department', 'employee.position', 'assigner.position'])->loadCount('workLogs');
        });
    }

    /**
     * Delete a task assignment unless it is completed or has recorded work logs.
     */
    public function delete(TaskAssignment $assignment): void
    {
        if ($assignment->status === 'completed' || $assignment->workLogs()->exists()) {
            throw new ConflictHttpException('Penugasan tidak dapat dihapus karena sudah selesai atau memiliki riwayat work log.');
        }

        DB::transaction(fn () => $assignment->delete());
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function applyListFilters(Builder $query, array $filters, string $soonBoundary): void
    {
        $today = now()->toDateString();

        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $like = $this->likeOperator($query);
            $query->where(function ($q) use ($search, $like): void {
                $q->whereHas('task', fn ($tq) => $tq->where('title', $like, "%{$search}%"))
                    ->orWhereHas('employee', fn ($eq) => $eq->where('full_name', $like, "%{$search}%")->orWhere('employee_code', $like, "%{$search}%"))
                    ->orWhereHas('assigner', fn ($aq) => $aq->where('full_name', $like, "%{$search}%"));
            });
        }
        if (! empty($filters['task_id'])) {
            $query->where('task_id', (int) $filters['task_id']);
        }
        if (! empty($filters['department_id'])) {
            $deptId = (int) $filters['department_id'];
            $query->where(fn ($q) => $q->whereHas('employee', fn ($eq) => $eq->where('department_id', $deptId))->orWhereHas('task', fn ($tq) => $tq->where('department_id', $deptId)));
        }
        if (! empty($filters['status']) && in_array($filters['status'], ['assigned', 'in_progress', 'completed'], true)) {
            $query->where('status', $filters['status']);
        }
        if (($filters['deadline_filter'] ?? '') === 'overdue') {
            $query->whereIn('status', ['assigned', 'in_progress'])->whereDate('deadline', '<', $today);
        } elseif (($filters['deadline_filter'] ?? '') === 'due_soon') {
            $query->whereIn('status', ['assigned', 'in_progress'])->whereDate('deadline', '>=', $today)->whereDate('deadline', '<=', $soonBoundary);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function buildSummary(Builder $summaryBase, string $soonBoundary): array
    {
        $activeRows = (clone $summaryBase)->whereIn('status', ['assigned', 'in_progress'])->with('task:id,estimated_hours')->get(['id', 'task_id', 'employee_id']);

        return [
            'total' => (clone $summaryBase)->count(),
            'active' => (clone $summaryBase)->whereIn('status', ['assigned', 'in_progress'])->count(),
            'completed' => (clone $summaryBase)->where('status', 'completed')->count(),
            'total_active_assigned_hours' => round((float) $activeRows->sum(fn ($item) => (float) ($item->task?->estimated_hours ?? 0)), 2),
            'deadline_pressure_count' => (clone $summaryBase)->whereIn('status', ['assigned', 'in_progress'])->whereDate('deadline', '<=', $soonBoundary)->count(),
            'overloaded_employees_count' => $activeRows->groupBy('employee_id')->filter(fn ($group) => $group->sum(fn ($item) => (float) ($item->task?->estimated_hours ?? 0)) > 40.0)->count(),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function collectUpdateFields(array $data, int $newTaskId, int $newEmployeeId): array
    {
        $fields = [];
        if (array_key_exists('task_id', $data)) {
            $fields['task_id'] = $newTaskId;
        }
        if (array_key_exists('employee_id', $data)) {
            $fields['employee_id'] = $newEmployeeId;
        }
        if (array_key_exists('deadline', $data)) {
            $fields['deadline'] = $data['deadline'];
        }
        if (array_key_exists('status', $data)) {
            $fields['status'] = $data['status'];
        }
        if (! empty($data['assigned_at'])) {
            $fields['assigned_at'] = $data['assigned_at'];
        }

        return $fields;
    }

    /**
     * Ensure the assignment deadline does not fall before the day the task was assigned.
     */
    private function guardDeadlineNotBeforeAssignment(?Carbon $assignedAt, string $deadline): void
    {
        if ($assignedAt === null) {
            return;
        }

        if (Carbon::parse($deadline)->startOfDay()->lt($assignedAt->copy()->startOfDay())) {
            throw new ConflictHttpException('Tenggat penugasan tidak boleh lebih awal dari tanggal penugasan.');
        }
    }

    private function guardAssignmentTargets(Task $task, Employee $employee, ?int $ignoreAssignmentId = null): void
    {
        if ($employee->status !== 'active') {
            throw new ConflictHttpException('Tidak dapat menugaskan pekerjaan kepada pegawai berstatus nonaktif.');
        }
        if ($task->status === 'cancelled') {
            throw new ConflictHttpException('Tidak dapat menugaskan tugas yang berstatus dibatalkan.');
        }
        $dup = TaskAssignment::query()->where('task_id', $task->id)->where('employee_id', $employee->id)
            ->when($ignoreAssignmentId !== null, fn ($q) => $q->where('id', '!=', $ignoreAssignmentId));
        if ($dup->exists()) {
            throw new ConflictHttpException('Tugas ini sudah ditugaskan kepada pegawai tersebut.');
        }
    }
}
