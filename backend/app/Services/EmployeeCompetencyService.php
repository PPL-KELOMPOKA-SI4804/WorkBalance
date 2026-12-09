<?php

namespace App\Services;

use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\UserAccount;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class EmployeeCompetencyService
{
    /**
     * Retrieve filtered employee competency records with skill gap metrics scoped by actor role.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $query = EmployeeCompetency::query()
            ->with(['competency', 'employee.department', 'employee.position']);

        if ($actor->role === 'employee') {
            $query->where('employee_id', $actor->employee?->id ?? 0);
        } else {
            if (! empty($filters['employee_id'])) {
                $query->where('employee_id', (int) $filters['employee_id']);
            }

            if (! empty($filters['department_id'])) {
                $departmentId = (int) $filters['department_id'];
                $query->whereHas('employee', fn ($eq) => $eq->where('department_id', $departmentId));
            }
        }

        if (! empty($filters['competency_id'])) {
            $query->where('competency_id', (int) $filters['competency_id']);
        }

        if (! empty($filters['category'])) {
            $category = trim((string) $filters['category']);
            $query->whereHas('competency', fn ($cq) => $cq->where('category', $category));
        }

        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $query->where(function ($q) use ($search) {
                $q->whereHas('competency', function ($cq) use ($search) {
                    $cq->where('name', 'like', "%{$search}%")
                        ->orWhere('category', 'like', "%{$search}%");
                })->orWhereHas('employee', function ($eq) use ($search) {
                    $eq->where('full_name', 'like', "%{$search}%")
                        ->orWhere('employee_code', 'like', "%{$search}%");
                })->orWhereHas('employee.department', function ($dq) use ($search) {
                    $dq->where('name', 'like', "%{$search}%")
                        ->orWhere('code', 'like', "%{$search}%");
                });
            });
        }

        if (! empty($filters['gap_status'])) {
            $gapStatus = trim((string) $filters['gap_status']);
            if ($gapStatus === 'met') {
                $query->whereColumn('current_level', '>=', 'target_level');
            } elseif ($gapStatus === 'gap') {
                $query->whereRaw('target_level = current_level + 1');
            } elseif ($gapStatus === 'critical_gap') {
                $query->whereRaw('target_level >= current_level + 2');
            }
        }

        $records = $query
            ->orderByRaw('CASE WHEN target_level >= current_level + 2 THEN 1 WHEN target_level = current_level + 1 THEN 2 ELSE 3 END')
            ->orderByDesc('last_assessed_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (EmployeeCompetency $record) => $this->enrichRecord($record))
            ->values();

        $summaryBase = EmployeeCompetency::query();
        if ($actor->role === 'employee') {
            $summaryBase->where('employee_id', $actor->employee?->id ?? 0);
        }

        $summaryRows = $summaryBase->get(['employee_id', 'current_level', 'target_level']);
        $total = $summaryRows->count();
        $metCount = 0;
        $gapCount = 0;
        $criticalGapCount = 0;
        $currentSum = 0;
        $targetSum = 0;
        $gapSum = 0;

        foreach ($summaryRows as $row) {
            $current = (int) $row->current_level;
            $target = (int) $row->target_level;
            $gap = max(0, $target - $current);

            $currentSum += $current;
            $targetSum += $target;
            $gapSum += $gap;

            if ($gap === 0) {
                $metCount++;
            } elseif ($gap === 1) {
                $gapCount++;
            } else {
                $criticalGapCount++;
            }
        }

        $belowTargetCount = $gapCount + $criticalGapCount;
        $targetAchievementRate = $total > 0 ? round(($metCount / $total) * 100, 1) : 0.0;
        $assessedEmployeesCount = $summaryRows->pluck('employee_id')->unique()->count();

        return [
            'employee_competencies' => $records,
            'summary' => [
                'total' => $total,
                'met_count' => $metCount,
                'gap_count' => $gapCount,
                'critical_gap_count' => $criticalGapCount,
                'below_target_count' => $belowTargetCount,
                'target_achievement_rate' => $targetAchievementRate,
                'average_current_level' => $total > 0 ? round($currentSum / $total, 2) : 0.0,
                'average_target_level' => $total > 0 ? round($targetSum / $total, 2) : 0.0,
                'average_gap' => $total > 0 ? round($gapSum / $total, 2) : 0.0,
                'assessed_employees_count' => $assessedEmployeesCount,
            ],
        ];
    }

    /**
     * Load detailed employee competency record with ownership check for employees.
     */
    public function find(EmployeeCompetency $record, UserAccount $actor): EmployeeCompetency
    {
        if ($actor->role === 'employee' && $record->employee_id !== $actor->employee?->id) {
            throw new AccessDeniedHttpException('Anda tidak memiliki izin untuk melihat data kompetensi pegawai lain.');
        }

        $record->load([
            'competency',
            'employee.department',
            'employee.position',
            'employee.employmentType',
        ]);

        return $this->enrichRecord($record);
    }

    /**
     * Record a competency assessment inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, UserAccount $actor): EmployeeCompetency
    {
        return DB::transaction(function () use ($data, $actor) {
            $employee = $this->resolveTargetEmployeeForCreate($data, $actor);
            $competencyId = (int) $data['competency_id'];

            $this->guardTarget($employee, $competencyId);

            $assessedAt = ! empty($data['last_assessed_at'])
                ? Carbon::parse((string) $data['last_assessed_at'])
                : now();

            $record = EmployeeCompetency::create([
                'employee_id' => $employee->id,
                'competency_id' => $competencyId,
                'current_level' => (int) $data['current_level'],
                'target_level' => (int) $data['target_level'],
                'last_assessed_at' => $assessedAt,
            ]);

            $record->load(['competency', 'employee.department', 'employee.position']);

            return $this->enrichRecord($record);
        });
    }

    /**
     * Update an existing employee competency assessment inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(EmployeeCompetency $record, array $data, UserAccount $actor): EmployeeCompetency
    {
        $this->assertOwnership($record, $actor, 'Anda tidak memiliki izin untuk mengubah data kompetensi pegawai lain.');

        if ($actor->role === 'employee' && array_key_exists('employee_id', $data)) {
            $requestedId = (int) $data['employee_id'];
            if ($requestedId !== ($actor->employee?->id ?? 0)) {
                throw new AccessDeniedHttpException('Pegawai hanya dapat memperbarui data kompetensi miliknya sendiri.');
            }
        }

        return DB::transaction(function () use ($record, $data) {
            $newEmployeeId = array_key_exists('employee_id', $data)
                ? (int) $data['employee_id']
                : $record->employee_id;
            $newCompetencyId = array_key_exists('competency_id', $data)
                ? (int) $data['competency_id']
                : $record->competency_id;

            if ($newEmployeeId !== $record->employee_id || $newCompetencyId !== $record->competency_id) {
                $employee = Employee::findOrFail($newEmployeeId);
                $this->guardTarget($employee, $newCompetencyId, $record->id);
            }

            $newCurrent = array_key_exists('current_level', $data)
                ? (int) $data['current_level']
                : (int) $record->current_level;
            $newTarget = array_key_exists('target_level', $data)
                ? (int) $data['target_level']
                : (int) $record->target_level;

            $levelsChanged = $newCurrent !== (int) $record->current_level || $newTarget !== (int) $record->target_level;

            if (array_key_exists('last_assessed_at', $data)) {
                $assessedAt = empty($data['last_assessed_at'])
                    ? null
                    : Carbon::parse((string) $data['last_assessed_at']);
            } elseif ($levelsChanged) {
                $assessedAt = now();
            } else {
                $assessedAt = $record->last_assessed_at;
            }

            $record->update([
                'employee_id' => $newEmployeeId,
                'competency_id' => $newCompetencyId,
                'current_level' => $newCurrent,
                'target_level' => $newTarget,
                'last_assessed_at' => $assessedAt,
            ]);

            $fresh = $record->fresh(['competency', 'employee.department', 'employee.position']);

            return $this->enrichRecord($fresh);
        });
    }

    /**
     * Delete an employee competency assessment with ownership enforcement.
     */
    public function delete(EmployeeCompetency $record, UserAccount $actor): void
    {
        $this->assertOwnership($record, $actor, 'Anda tidak memiliki izin untuk menghapus data kompetensi pegawai lain.');

        DB::transaction(function () use ($record) {
            $record->delete();
        });
    }

    /**
     * Attach derived skill-gap attributes to an employee competency record.
     */
    private function enrichRecord(EmployeeCompetency $record): EmployeeCompetency
    {
        $current = (int) $record->current_level;
        $target = (int) $record->target_level;
        $gap = max(0, $target - $current);
        $attainmentRate = $target > 0
            ? round(min(100.0, ($current / $target) * 100), 1)
            : 100.0;

        $gapStatus = match (true) {
            $gap === 0 => 'met',
            $gap === 1 => 'gap',
            default => 'critical_gap',
        };

        $record->setAttribute('gap', $gap);
        $record->setAttribute('attainment_rate', $attainmentRate);
        $record->setAttribute('gap_status', $gapStatus);
        $record->setAttribute('needs_training', $gap > 0);

        return $record;
    }

    /**
     * Resolve and authorize the target employee when creating a record.
     *
     * @param  array<string, mixed>  $data
     */
    private function resolveTargetEmployeeForCreate(array $data, UserAccount $actor): Employee
    {
        if ($actor->role === 'employee') {
            $actorEmployee = $actor->employee;
            if (! $actorEmployee) {
                throw new AccessDeniedHttpException('Akun pegawai belum terhubung dengan profil data pegawai.');
            }

            if (! empty($data['employee_id']) && (int) $data['employee_id'] !== $actorEmployee->id) {
                throw new AccessDeniedHttpException('Pegawai hanya dapat mencatat kompetensi untuk dirinya sendiri.');
            }

            return $actorEmployee;
        }

        if (empty($data['employee_id'])) {
            throw ValidationException::withMessages([
                'employee_id' => ['Pegawai wajib dipilih.'],
            ]);
        }

        return Employee::findOrFail((int) $data['employee_id']);
    }

    /**
     * Guard against inactive employees and duplicate competency records.
     */
    private function guardTarget(Employee $employee, int $competencyId, ?int $ignoreId = null): void
    {
        if ($employee->status !== 'active') {
            throw new ConflictHttpException('Tidak dapat mencatat kompetensi untuk pegawai berstatus nonaktif.');
        }

        $duplicateQuery = EmployeeCompetency::query()
            ->where('employee_id', $employee->id)
            ->where('competency_id', $competencyId);

        if ($ignoreId !== null) {
            $duplicateQuery->where('id', '!=', $ignoreId);
        }

        if ($duplicateQuery->exists()) {
            throw new ConflictHttpException('Pegawai tersebut sudah memiliki catatan untuk kompetensi ini.');
        }
    }

    /**
     * Enforce ownership restriction when the actor holds the employee role.
     */
    private function assertOwnership(EmployeeCompetency $record, UserAccount $actor, string $message): void
    {
        if ($actor->role === 'employee' && $record->employee_id !== $actor->employee?->id) {
            throw new AccessDeniedHttpException($message);
        }
    }
}
