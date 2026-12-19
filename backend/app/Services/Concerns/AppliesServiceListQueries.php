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
     */
    protected function applyEmployeeRoleScope(
        Builder $query,
        UserAccount $actor,
        array $filters,
        string $column = 'employee_id',
        string $filterKey = 'employee_id',
        ?Builder $summaryBase = null
    ): void {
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
     * Apply LIKE search over direct columns plus employee/department identity fields on a named relation.
     *
     * @param  array<int, string>  $directColumns
     */
    protected function applyEmployeeAndDepartmentSearch(
        Builder $query,
        string $search,
        string $employeeRelation,
        array $directColumns = []
    ): void {
        $needle = trim($search);
        if ($needle === '') {
            return;
        }

        $query->where(function (Builder $q) use ($needle, $employeeRelation, $directColumns): void {
            foreach ($directColumns as $index => $col) {
                $method = $index === 0 ? 'where' : 'orWhere';
                $q->{$method}($col, 'like', "%{$needle}%");
            }

            $q->orWhereHas($employeeRelation, function (Builder $eq) use ($needle): void {
                $eq->where('full_name', 'like', "%{$needle}%")
                    ->orWhere('employee_code', 'like', "%{$needle}%");
            })->orWhereHas('department', function (Builder $dq) use ($needle): void {
                $dq->where('name', 'like', "%{$needle}%")
                    ->orWhere('code', 'like', "%{$needle}%");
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
}
