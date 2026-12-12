<?php

namespace App\Services;

use App\Models\EmploymentType;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class EmploymentTypeService
{
    /**
     * Retrieve all employment types along with linked employee counts.
     *
     * @return Collection<int, EmploymentType>
     */
    public function list(): Collection
    {
        return EmploymentType::query()
            ->withCount($this->employmentTypeCounts())
            ->orderBy('id')
            ->get();
    }

    /**
     * Load a single employment type with linked employee counts.
     */
    public function find(EmploymentType $employmentType): EmploymentType
    {
        return $employmentType->loadCount($this->employmentTypeCounts());
    }

    /**
     * Create a new employment type inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): EmploymentType
    {
        return DB::transaction(function () use ($data) {
            $type = EmploymentType::create([
                'name' => trim((string) $data['name']),
                'work_days_per_week' => (int) $data['work_days_per_week'],
                'normal_weekly_hours' => (int) $data['normal_weekly_hours'],
            ]);

            return $type->loadCount($this->employmentTypeCounts());
        });
    }

    /**
     * Update an existing employment type inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(EmploymentType $employmentType, array $data): EmploymentType
    {
        return DB::transaction(function () use ($employmentType, $data) {
            $fields = [];

            if (array_key_exists('name', $data)) {
                $fields['name'] = trim((string) $data['name']);
            }

            if (array_key_exists('work_days_per_week', $data)) {
                $fields['work_days_per_week'] = (int) $data['work_days_per_week'];
            }

            if (array_key_exists('normal_weekly_hours', $data)) {
                $fields['normal_weekly_hours'] = (int) $data['normal_weekly_hours'];
            }

            if ($fields !== []) {
                $employmentType->update($fields);
            }

            return $employmentType->fresh()->loadCount($this->employmentTypeCounts());
        });
    }

    /**
     * Delete an employment type inside a transaction unless still referenced by employees.
     */
    public function delete(EmploymentType $employmentType): void
    {
        if ($employmentType->employees()->exists()) {
            throw new ConflictHttpException('Jenis kepegawaian tidak dapat dihapus karena masih digunakan oleh pegawai.');
        }

        DB::transaction(function () use ($employmentType) {
            $employmentType->delete();
        });
    }

    /**
     * Shared eager-count specification for employment type queries.
     *
     * @return array<int|string, mixed>
     */
    private function employmentTypeCounts(): array
    {
        return [
            'employees',
            'employees as active_employees_count' => fn ($q) => $q->where('status', 'active'),
        ];
    }
}
