<?php

namespace App\Services;

use App\Models\Position;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class PositionService
{
    /**
     * Retrieve positions with linked employee counts and optional filtering.
     *
     * @param  array<string, mixed>  $filters
     * @return Collection<int, Position>
     */
    public function list(array $filters = []): Collection
    {
        $query = Position::query()->withCount($this->positionCounts());

        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('level', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if (! empty($filters['level'])) {
            $query->where('level', trim((string) $filters['level']));
        }

        return $query->orderBy('title')->get();
    }

    /**
     * Load complete details of a single position including linked employees.
     */
    public function find(Position $position): Position
    {
        return $position
            ->load(['employees.department', 'employees.employmentType'])
            ->loadCount($this->positionCounts());
    }

    /**
     * Create a new position inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): Position
    {
        return DB::transaction(function () use ($data) {
            $description = isset($data['description']) ? trim((string) $data['description']) : null;

            $position = Position::create([
                'title' => trim((string) $data['title']),
                'level' => trim((string) $data['level']),
                'description' => $description === '' ? null : $description,
            ]);

            return $position->loadCount($this->positionCounts());
        });
    }

    /**
     * Update an existing position inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(Position $position, array $data): Position
    {
        return DB::transaction(function () use ($position, $data) {
            $fields = [];

            if (array_key_exists('title', $data)) {
                $fields['title'] = trim((string) $data['title']);
            }

            if (array_key_exists('level', $data)) {
                $fields['level'] = trim((string) $data['level']);
            }

            if (array_key_exists('description', $data)) {
                $description = $data['description'] !== null ? trim((string) $data['description']) : null;
                $fields['description'] = $description === '' ? null : $description;
            }

            if ($fields !== []) {
                $position->update($fields);
            }

            return $position->fresh()->loadCount($this->positionCounts());
        });
    }

    /**
     * Delete a position only when it is not referenced by any employee record.
     */
    public function delete(Position $position): void
    {
        if ($position->employees()->exists()) {
            throw new ConflictHttpException('Jabatan tidak dapat dihapus karena masih digunakan oleh pegawai terdaftar.');
        }

        DB::transaction(function () use ($position) {
            $position->delete();
        });
    }

    /**
     * Shared eager-count specification for position queries.
     *
     * @return array<int|string, mixed>
     */
    private function positionCounts(): array
    {
        return [
            'employees',
            'employees as active_employees_count' => fn ($q) => $q->where('status', 'active'),
        ];
    }
}
