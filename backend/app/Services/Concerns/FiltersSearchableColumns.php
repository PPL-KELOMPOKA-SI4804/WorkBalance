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
        // Escape SQL LIKE wildcards using '!' so '%' and '_' are matched literally across pgsql/mysql/sqlite.
        $escaped = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $term);
        $pattern = "%{$escaped}%";
        $operator = $query->getConnection()->getDriverName() === 'pgsql' ? 'ILIKE' : 'LIKE';

        $query->where(function (Builder $q) use ($pattern, $operator, $columns, $relationColumns): void {
            $grammar = $q->getGrammar();

            foreach ($columns as $column) {
                $wrapped = $grammar->wrap($q->qualifyColumn($column));
                $q->orWhereRaw("{$wrapped} {$operator} ? ESCAPE '!'", [$pattern]);
            }

            foreach ($relationColumns as $relation => $relCols) {
                $q->orWhereHas($relation, function (Builder $rq) use ($pattern, $operator, $relCols): void {
                    $rq->where(function (Builder $inner) use ($pattern, $operator, $relCols): void {
                        $innerGrammar = $inner->getGrammar();

                        foreach ($relCols as $col) {
                            $wrapped = $innerGrammar->wrap($inner->qualifyColumn($col));
                            $inner->orWhereRaw("{$wrapped} {$operator} ? ESCAPE '!'", [$pattern]);
                        }
                    });
                });
            }
        });
    }
}
