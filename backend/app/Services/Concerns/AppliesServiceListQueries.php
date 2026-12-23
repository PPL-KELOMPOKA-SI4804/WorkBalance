<?php

namespace App\Services\Concerns;

use App\Models\UserAccount;
use Illuminate\Database\Eloquent\Builder;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

trait AppliesServiceListQueries
{
    /**
     * Scope queries strictly to the employee's own records when actor holds the employee role.
     *
     * @param  array<string, mixed>  $filters
     * @param  array{column?: string, filter_key?: string, summary_base?: Builder|null}  $options
     */
    protected function applyEmployeeRoleScope(
        Builder $query,
        UserAccount $actor,
        array $filters,
        array $options = []
    ): void {
        $column = $options['column'] ?? 'employee_id';
        $filterKey = $options['filter_key'] ?? $column;
        $summaryBase = $options['summary_base'] ?? null;

        if ($actor->role === 'employee') {
            $employeeId = $actor->employee?->id ?? 0;
            $query->where($column, $employeeId);
            $summaryBase?->where($column, $employeeId);

            return;
        }

        if (! empty($filters[$filterKey])) {
            $query->where($column, (int) $filters[$filterKey]);
        }
    }

    protected function assertEmployeeRecordOwnership(
        UserAccount $actor,
        ?int $ownerEmployeeId,
        string $message
    ): void {
        if ($actor->role === 'employee' && $ownerEmployeeId !== ($actor->employee?->id ?? 0)) {
            throw new AccessDeniedHttpException($message);
        }
    }

    /**
     * Resolve case-insensitive LIKE operator for the active database driver.
     */
    protected function likeOperator(Builder $query): string
    {
        return $query->getConnection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
    }

    /**
     * Apply LIKE/ILIKE search over direct columns and optional relation callback.
     *
     * @param  array<int, string>  $columns
     */
    protected function applyDirectColumnsSearch(
        Builder $query,
        mixed $search,
        array $columns,
        ?callable $extra = null
    ): void {
        $needle = is_string($search) ? trim($search) : '';
        if ($needle === '') {
            return;
        }

        $like = $this->likeOperator($query);

        $query->where(function (Builder $q) use ($needle, $like, $columns, $extra): void {
            foreach ($columns as $index => $col) {
                $method = $index === 0 ? 'where' : 'orWhere';
                $q->{$method}($col, $like, "%{$needle}%");
            }

            if ($extra !== null) {
                $extra($q, $needle);
            }
        });
    }

    /**
     * Apply LIKE/ILIKE search over direct columns plus employee/department identity fields on a named relation.
     *
     * @param  array<int, string>  $directColumns
     */
    protected function applyEmployeeAndDepartmentSearch(
        Builder $query,
        string $search,
        string $employeeRelation,
        array $directColumns = []
    ): void {
        $like = $this->likeOperator($query);

        $this->applyDirectColumnsSearch($query, $search, $directColumns, function (Builder $q, string $needle) use ($employeeRelation, $like): void {
            $q->orWhereHas($employeeRelation, function (Builder $eq) use ($needle, $like): void {
                $eq->where('full_name', $like, "%{$needle}%")
                    ->orWhere('employee_code', $like, "%{$needle}%");
            })->orWhereHas('department', function (Builder $dq) use ($needle, $like): void {
                $dq->where('name', $like, "%{$needle}%")
                    ->orWhere('code', $like, "%{$needle}%");
            });
        });
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    protected function applyDateRangeFilters(Builder $query, array $filters, string $column): void
    {
        if (! empty($filters['date_from'])) {
            $query->whereDate($column, '>=', trim((string) $filters['date_from']));
        }
        if (! empty($filters['date_to'])) {
            $query->whereDate($column, '<=', trim((string) $filters['date_to']));
        }
    }

    /**
     * @param  array<string, mixed>  $filters
     * @param  array<int, string>  $allowed
     */
    protected function applyEnumFilter(Builder $query, array $filters, string $key, array $allowed): void
    {
        if (! empty($filters[$key]) && in_array($filters[$key], $allowed, true)) {
            $query->where($key, $filters[$key]);
        }
    }
}
