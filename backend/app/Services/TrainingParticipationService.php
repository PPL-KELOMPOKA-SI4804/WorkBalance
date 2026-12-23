<?php

namespace App\Services;

use App\Models\Employee;
use App\Models\TrainingParticipation;
use App\Models\UserAccount;
use App\Services\Concerns\AppliesServiceListQueries;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class TrainingParticipationService
{
    use AppliesServiceListQueries;

    /**
     * Retrieve filtered training participations and coverage metrics scoped by actor role.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $query = TrainingParticipation::query()->with(['training', 'employee.department', 'employee.position']);
        $summaryBase = TrainingParticipation::query();

        $this->applyEmployeeRoleScope($query, $actor, $filters, ['summary_base' => $summaryBase]);
        $this->applyListFilters($query, $filters);

        $participations = $query
            ->orderByRaw("CASE status WHEN 'enrolled' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END")
            ->orderByDesc('id')->get();

        return [
            'participations' => $participations,
            'summary' => $this->buildSummary($summaryBase, $actor),
        ];
    }

    /**
     * Load complete details of a participation record with ownership guard for employees.
     */
    public function find(TrainingParticipation $participation, UserAccount $actor): TrainingParticipation
    {
        $this->assertEmployeeRecordOwnership($actor, $participation->employee_id, 'Anda tidak memiliki izin untuk melihat data keikutsertaan pelatihan pegawai lain.');

        return $participation->load(['training', 'employee.department', 'employee.position', 'employee.employmentType']);
    }

    /**
     * Enroll an active employee into a training program inside a transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): TrainingParticipation
    {
        return DB::transaction(function () use ($data): TrainingParticipation {
            $trainingId = (int) $data['training_id'];
            $employee = Employee::findOrFail((int) $data['employee_id']);
            $this->guardTarget($trainingId, $employee);

            $status = $data['status'] ?? 'enrolled';
            $completionDate = $status === 'completed'
                ? (! empty($data['completion_date']) ? $data['completion_date'] : now()->toDateString())
                : null;

            $participation = TrainingParticipation::create([
                'training_id' => $trainingId,
                'employee_id' => $employee->id,
                'status' => $status,
                'completion_date' => $completionDate,
            ]);

            return $participation->load(['training', 'employee.department', 'employee.position']);
        });
    }

    /**
     * Update a training participation status or enrollment inside a transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(TrainingParticipation $participation, array $data): TrainingParticipation
    {
        return DB::transaction(function () use ($participation, $data): TrainingParticipation {
            $newTrainingId = array_key_exists('training_id', $data) ? (int) $data['training_id'] : $participation->training_id;
            $newEmployeeId = array_key_exists('employee_id', $data) ? (int) $data['employee_id'] : $participation->employee_id;

            if ($newTrainingId !== $participation->training_id || $newEmployeeId !== $participation->employee_id) {
                $this->guardTarget($newTrainingId, Employee::findOrFail($newEmployeeId), $participation->id);
            }

            $newStatus = array_key_exists('status', $data) ? $data['status'] : $participation->status;
            $completionDate = $newStatus === 'completed'
                ? ((! empty($data['completion_date'])) ? $data['completion_date'] : ($participation->completion_date?->toDateString() ?? now()->toDateString()))
                : null;

            $participation->update([
                'training_id' => $newTrainingId,
                'employee_id' => $newEmployeeId,
                'status' => $newStatus,
                'completion_date' => $completionDate,
            ]);

            return $participation->fresh(['training', 'employee.department', 'employee.position']);
        });
    }

    /**
     * Delete a training participation unless it is already completed.
     */
    public function delete(TrainingParticipation $participation): void
    {
        if ($participation->status === 'completed') {
            throw new ConflictHttpException('Data keikutsertaan pelatihan yang sudah lulus (completed) tidak dapat dihapus untuk menjaga riwayat kompetensi.');
        }

        DB::transaction(fn () => $participation->delete());
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function applyListFilters(Builder $query, array $filters): void
    {
        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $like = $this->likeOperator($query);
            $query->where(function ($q) use ($search, $like): void {
                $q->whereHas('training', fn ($tq) => $tq->where('title', $like, "%{$search}%")->orWhere('category', $like, "%{$search}%")->orWhere('provider', $like, "%{$search}%"))
                    ->orWhereHas('employee', fn ($eq) => $eq->where('full_name', $like, "%{$search}%")->orWhere('employee_code', $like, "%{$search}%"));
            });
        }
        if (! empty($filters['training_id'])) {
            $query->where('training_id', (int) $filters['training_id']);
        }
        if (! empty($filters['department_id'])) {
            $deptId = (int) $filters['department_id'];
            $query->whereHas('employee', fn ($eq) => $eq->where('department_id', $deptId));
        }
        if (! empty($filters['status']) && in_array($filters['status'], ['enrolled', 'completed', 'dropped'], true)) {
            $query->where('status', $filters['status']);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function buildSummary(Builder $summaryBase, UserAccount $actor): array
    {
        $trainedCount = (clone $summaryBase)->whereIn('status', ['enrolled', 'completed'])->distinct('employee_id')->count('employee_id');

        if ($actor->role === 'employee') {
            $coverageRate = $trainedCount > 0 ? 100.0 : 0.0;
        } else {
            $activeCount = Employee::where('status', 'active')->count();
            $trainedActive = TrainingParticipation::query()->whereIn('status', ['enrolled', 'completed'])
                ->whereHas('employee', fn ($eq) => $eq->where('status', 'active'))->distinct('employee_id')->count('employee_id');
            $coverageRate = $activeCount > 0 ? round(($trainedActive / $activeCount) * 100, 1) : 0.0;
        }

        return [
            'total' => (clone $summaryBase)->count(),
            'enrolled' => (clone $summaryBase)->where('status', 'enrolled')->count(),
            'completed' => (clone $summaryBase)->where('status', 'completed')->count(),
            'dropped' => (clone $summaryBase)->where('status', 'dropped')->count(),
            'trained_employees_count' => $trainedCount,
            'training_coverage_rate' => $coverageRate,
        ];
    }

    private function guardTarget(int $trainingId, Employee $employee, ?int $ignoreId = null): void
    {
        if ($employee->status !== 'active') {
            throw new ConflictHttpException('Tidak dapat mendaftarkan pegawai berstatus nonaktif ke program pelatihan.');
        }

        $duplicateExists = TrainingParticipation::query()
            ->where('training_id', $trainingId)->where('employee_id', $employee->id)
            ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))->exists();

        if ($duplicateExists) {
            throw new ConflictHttpException('Pegawai tersebut sudah terdaftar pada program pelatihan ini.');
        }
    }
}
