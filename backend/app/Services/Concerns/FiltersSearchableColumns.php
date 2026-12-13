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
        // Escape SQL LIKE wildcards using '!' so '%' and '_' are matched literally on MySQL & SQLite.
        $escaped = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $term);
        $pattern = "%{$escaped}%";

        $query->where(function (Builder $q) use ($pattern, $columns, $relationColumns): void {
            $grammar = $q->getGrammar();

            foreach ($columns as $column) {
                $wrapped = $grammar->wrap($q->qualifyColumn($column));
                $q->orWhereRaw("{$wrapped} LIKE ? ESCAPE '!'", [$pattern]);
            }

            foreach ($relationColumns as $relation => $relCols) {
                $q->orWhereHas($relation, function (Builder $rq) use ($pattern, $relCols): void {
                    $rq->where(function (Builder $inner) use ($pattern, $relCols): void {
                        $innerGrammar = $inner->getGrammar();

                        foreach ($relCols as $col) {
                            $wrapped = $innerGrammar->wrap($inner->qualifyColumn($col));
                            $inner->orWhereRaw("{$wrapped} LIKE ? ESCAPE '!'", [$pattern]);
                        }
                    });
                });
            }
        });
    }
}
