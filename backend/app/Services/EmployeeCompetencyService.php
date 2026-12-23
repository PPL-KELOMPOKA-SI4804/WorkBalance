<?php

namespace App\Services;

use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\UserAccount;
use App\Services\Concerns\AppliesServiceListQueries;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class EmployeeCompetencyService
{
    use AppliesServiceListQueries;

    /**
     * Retrieve filtered employee competency records with skill gap metrics scoped by actor role.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $query = EmployeeCompetency::query()->with(['competency', 'employee.department', 'employee.position']);
        $summaryBase = EmployeeCompetency::query();

        $this->applyEmployeeRoleScope($query, $actor, $filters, ['summary_base' => $summaryBase]);
        $this->applyListFilters($query, $actor, $filters);

        $records = $query
            ->orderByRaw('CASE WHEN target_level >= current_level + 2 THEN 1 WHEN target_level = current_level + 1 THEN 2 ELSE 3 END')
            ->orderByDesc('last_assessed_at')->orderByDesc('id')->get()
            ->map(fn (EmployeeCompetency $record) => $this->enrichRecord($record))->values();

        return [
            'employee_competencies' => $records,
            'summary' => $this->buildSummary($summaryBase),
        ];
    }

    /**
     * Load detailed employee competency record with ownership check for employees.
     */
    public function find(EmployeeCompetency $record, UserAccount $actor): EmployeeCompetency
    {
        $this->assertEmployeeRecordOwnership($actor, $record->employee_id, 'Anda tidak memiliki izin untuk melihat data kompetensi pegawai lain.');

        return $this->enrichRecord($record->load(['competency', 'employee.department', 'employee.position', 'employee.employmentType']));
    }

    /**
     * Record a competency assessment inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, UserAccount $actor): EmployeeCompetency
    {
        return DB::transaction(function () use ($data, $actor): EmployeeCompetency {
            $employee = $this->resolveTargetEmployeeForCreate($data, $actor);
            $competencyId = (int) $data['competency_id'];
            $this->guardTarget($employee, $competencyId);

            $record = EmployeeCompetency::create([
                'employee_id' => $employee->id,
                'competency_id' => $competencyId,
                'current_level' => (int) $data['current_level'],
                'target_level' => (int) $data['target_level'],
                'last_assessed_at' => ! empty($data['last_assessed_at']) ? Carbon::parse((string) $data['last_assessed_at']) : now(),
            ]);

            return $this->enrichRecord($record->load(['competency', 'employee.department', 'employee.position']));
        });
    }

    /**
     * Update an existing employee competency assessment inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(EmployeeCompetency $record, array $data, UserAccount $actor): EmployeeCompetency
    {
        $this->assertEmployeeRecordOwnership($actor, $record->employee_id, 'Anda tidak memiliki izin untuk mengubah data kompetensi pegawai lain.');
        if ($actor->role === 'employee' && array_key_exists('employee_id', $data) && (int) $data['employee_id'] !== ($actor->employee?->id ?? 0)) {
            throw new AccessDeniedHttpException('Pegawai hanya dapat memperbarui data kompetensi miliknya sendiri.');
        }

        return DB::transaction(function () use ($record, $data): EmployeeCompetency {
            $newEmployeeId = array_key_exists('employee_id', $data) ? (int) $data['employee_id'] : $record->employee_id;
            $newCompetencyId = array_key_exists('competency_id', $data) ? (int) $data['competency_id'] : $record->competency_id;
            if ($newEmployeeId !== $record->employee_id || $newCompetencyId !== $record->competency_id) {
                $this->guardTarget(Employee::findOrFail($newEmployeeId), $newCompetencyId, $record->id);
            }

            $newCurrent = array_key_exists('current_level', $data) ? (int) $data['current_level'] : (int) $record->current_level;
            $newTarget = array_key_exists('target_level', $data) ? (int) $data['target_level'] : (int) $record->target_level;

            $record->update([
                'employee_id' => $newEmployeeId,
                'competency_id' => $newCompetencyId,
                'current_level' => $newCurrent,
                'target_level' => $newTarget,
                'last_assessed_at' => $this->resolveAssessedAt($record, $data, $newCurrent, $newTarget),
            ]);

            return $this->enrichRecord($record->fresh(['competency', 'employee.department', 'employee.position']));
        });
    }

    /**
     * Delete an employee competency assessment with ownership enforcement.
     */
    public function delete(EmployeeCompetency $record, UserAccount $actor): void
    {
        $this->assertEmployeeRecordOwnership($actor, $record->employee_id, 'Anda tidak memiliki izin untuk menghapus data kompetensi pegawai lain.');

        DB::transaction(fn () => $record->delete());
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function applyListFilters(Builder $query, UserAccount $actor, array $filters): void
    {
        if ($actor->role !== 'employee' && ! empty($filters['department_id'])) {
            $deptId = (int) $filters['department_id'];
            $query->whereHas('employee', fn ($eq) => $eq->where('department_id', $deptId));
        }
        if (! empty($filters['competency_id'])) {
            $query->where('competency_id', (int) $filters['competency_id']);
        }
        if (! empty($filters['category'])) {
            $query->whereHas('competency', fn ($cq) => $cq->where('category', trim((string) $filters['category'])));
        }
        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $like = $this->likeOperator($query);
            $query->where(function ($q) use ($search, $like): void {
                $q->whereHas('competency', fn ($cq) => $cq->where('name', $like, "%{$search}%")->orWhere('category', $like, "%{$search}%"))
                    ->orWhereHas('employee', fn ($eq) => $eq->where('full_name', $like, "%{$search}%")->orWhere('employee_code', $like, "%{$search}%"))
                    ->orWhereHas('employee.department', fn ($dq) => $dq->where('name', $like, "%{$search}%")->orWhere('code', $like, "%{$search}%"));
            });
        }
        $this->applyGapStatusFilter($query, (string) ($filters['gap_status'] ?? ''));
    }

    private function applyGapStatusFilter(Builder $query, string $gapStatus): void
    {
        if (trim($gapStatus) === 'met') {
            $query->whereColumn('current_level', '>=', 'target_level');
        } elseif (trim($gapStatus) === 'gap') {
            $query->whereRaw('target_level = current_level + 1');
        } elseif (trim($gapStatus) === 'critical_gap') {
            $query->whereRaw('target_level >= current_level + 2');
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function buildSummary(Builder $summaryBase): array
    {
        $rows = $summaryBase->get(['employee_id', 'current_level', 'target_level']);
        $total = $rows->count();
        $metCount = 0;
        $gapCount = 0;
        $criticalGapCount = 0;
        $currentSum = 0;
        $targetSum = 0;
        $gapSum = 0;

        foreach ($rows as $row) {
            $gap = max(0, (int) $row->target_level - (int) $row->current_level);
            $currentSum += (int) $row->current_level;
            $targetSum += (int) $row->target_level;
            $gapSum += $gap;
            match (true) {
                $gap === 0 => $metCount++,
                $gap === 1 => $gapCount++,
                default => $criticalGapCount++,
            };
        }

        return [
            'total' => $total,
            'met_count' => $metCount,
            'gap_count' => $gapCount,
            'critical_gap_count' => $criticalGapCount,
            'below_target_count' => $gapCount + $criticalGapCount,
            'target_achievement_rate' => $total > 0 ? round(($metCount / $total) * 100, 1) : 0.0,
            'average_current_level' => $total > 0 ? round($currentSum / $total, 2) : 0.0,
            'average_target_level' => $total > 0 ? round($targetSum / $total, 2) : 0.0,
            'average_gap' => $total > 0 ? round($gapSum / $total, 2) : 0.0,
            'assessed_employees_count' => $rows->pluck('employee_id')->unique()->count(),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function resolveAssessedAt(EmployeeCompetency $record, array $data, int $newCurrent, int $newTarget): mixed
    {
        if (array_key_exists('last_assessed_at', $data)) {
            return empty($data['last_assessed_at']) ? null : Carbon::parse((string) $data['last_assessed_at']);
        }
        $levelsChanged = $newCurrent !== (int) $record->current_level || $newTarget !== (int) $record->target_level;

        return $levelsChanged ? now() : $record->last_assessed_at;
    }

    private function enrichRecord(EmployeeCompetency $record): EmployeeCompetency
    {
        $current = (int) $record->current_level;
        $target = (int) $record->target_level;
        $gap = max(0, $target - $current);
        $gapStatus = match (true) {
            $gap === 0 => 'met',
            $gap === 1 => 'gap',
            default => 'critical_gap',
        };

        $record->setAttribute('gap', $gap);
        $record->setAttribute('attainment_rate', $target > 0 ? round(min(100.0, ($current / $target) * 100), 1) : 100.0);
        $record->setAttribute('gap_status', $gapStatus);
        $record->setAttribute('needs_training', $gap > 0);

        return $record;
    }

    /**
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
            throw ValidationException::withMessages(['employee_id' => ['Pegawai wajib dipilih.']]);
        }

        return Employee::findOrFail((int) $data['employee_id']);
    }

    private function guardTarget(Employee $employee, int $competencyId, ?int $ignoreId = null): void
    {
        if ($employee->status !== 'active') {
            throw new ConflictHttpException('Tidak dapat mencatat kompetensi untuk pegawai berstatus nonaktif.');
        }

        $duplicateExists = EmployeeCompetency::query()
            ->where('employee_id', $employee->id)->where('competency_id', $competencyId)
            ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))->exists();

        if ($duplicateExists) {
            throw new ConflictHttpException('Pegawai tersebut sudah memiliki catatan untuk kompetensi ini.');
        }
    }
}
