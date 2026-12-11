<?php

namespace App\Services\Concerns;

use Illuminate\Database\Eloquent\Builder;

trait FiltersSearchableColumns
{
    /**
     * Apply a substring filter across direct and related model columns.
     *
     * @param  list<string>  $columns
     * @param  array<string, list<string>>  $relationColumns
     */
    protected function applySearchFilter(
        Builder $query,
        mixed $rawSearch,
        array $columns,
        array $relationColumns = []
    ): void {
        if (! is_string($rawSearch) || trim($rawSearch) === '') {
            return;
        }

        $term = trim($rawSearch);
        $pattern = "%{$term}%";

        $query->where(function (Builder $q) use ($pattern, $columns, $relationColumns): void {
            foreach ($columns as $column) {
                $q->orWhere($column, 'like', $pattern);
            }

            foreach ($relationColumns as $relation => $relCols) {
                $q->orWhereHas($relation, function (Builder $rq) use ($pattern, $relCols): void {
                    $rq->where(function (Builder $inner) use ($pattern, $relCols): void {
                        foreach ($relCols as $col) {
                            $inner->orWhere($col, 'like', $pattern);
                        }
                    });
                });
            }
        });
    }
}
