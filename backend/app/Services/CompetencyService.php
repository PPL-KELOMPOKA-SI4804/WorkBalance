<?php

namespace App\Services;

use App\Models\Competency;
use App\Models\EmployeeCompetency;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class CompetencyService
{
    /**
     * Retrieve competency catalog records with assessment counts and summary metadata.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters = []): array
    {
        $query = Competency::query()->withCount('employeeCompetencies');

        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('category', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if (! empty($filters['category'])) {
            $query->where('category', trim((string) $filters['category']));
        }

        $competencies = $query
            ->orderBy('category')
            ->orderBy('name')
            ->get();

        $categories = Competency::query()
            ->select('category')
            ->distinct()
            ->orderBy('category')
            ->pluck('category')
            ->values();

        return [
            'competencies' => $competencies,
            'categories' => $categories,
            'summary' => [
                'total' => Competency::query()->count(),
                'categories_count' => $categories->count(),
                'assessed_records_count' => EmployeeCompetency::query()->count(),
            ],
        ];
    }

    /**
     * Load complete details of a competency along with linked employee assessments.
     */
    public function find(Competency $competency): Competency
    {
        return $competency
            ->loadCount('employeeCompetencies')
            ->load([
                'employeeCompetencies.employee.department',
                'employeeCompetencies.employee.position',
            ]);
    }

    /**
     * Create a new competency catalog record inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): Competency
    {
        return DB::transaction(function () use ($data) {
            $description = isset($data['description']) ? trim((string) $data['description']) : null;

            $competency = Competency::create([
                'name' => trim((string) $data['name']),
                'category' => trim((string) $data['category']),
                'description' => $description === '' ? null : $description,
            ]);

            return $competency->loadCount('employeeCompetencies');
        });
    }

    /**
     * Update an existing competency catalog record inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(Competency $competency, array $data): Competency
    {
        return DB::transaction(function () use ($competency, $data) {
            $fields = [];

            if (array_key_exists('name', $data)) {
                $fields['name'] = trim((string) $data['name']);
            }

            if (array_key_exists('category', $data)) {
                $fields['category'] = trim((string) $data['category']);
            }

            if (array_key_exists('description', $data)) {
                $description = $data['description'] !== null ? trim((string) $data['description']) : null;
                $fields['description'] = $description === '' ? null : $description;
            }

            if ($fields !== []) {
                $competency->update($fields);
            }

            return $competency->fresh()->loadCount('employeeCompetencies');
        });
    }

    /**
     * Delete a competency catalog record only if no employee assessments reference it.
     */
    public function delete(Competency $competency): void
    {
        if ($competency->employeeCompetencies()->exists()) {
            throw new ConflictHttpException(
                'Kompetensi tidak dapat dihapus karena masih digunakan pada catatan penilaian kompetensi pegawai.'
            );
        }

        DB::transaction(function () use ($competency) {
            $competency->delete();
        });
    }
}
