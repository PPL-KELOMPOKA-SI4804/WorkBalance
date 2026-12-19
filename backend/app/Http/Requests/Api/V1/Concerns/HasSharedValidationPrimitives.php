<?php

namespace App\Http\Requests\Api\V1\Concerns;

use Illuminate\Validation\Rule;

trait HasSharedValidationPrimitives
{
    /**
     * @param  array<int, mixed>  $rules
     * @return array<int, mixed>
     */
    protected function requiredFieldRule(bool $isUpdate, array $rules): array
    {
        return array_merge($isUpdate ? ['sometimes', 'required'] : ['required'], $rules);
    }

    protected function uniqueFieldRule(string $table, string $column, ?int $ignoreId = null): mixed
    {
        return $ignoreId !== null
            ? Rule::unique($table, $column)->ignore($ignoreId)
            : "unique:{$table},{$column}";
    }

    /**
     * @return array<int, string>
     */
    protected function optionalDepartmentFieldRule(bool $isUpdate): array
    {
        $prefix = $isUpdate ? ['sometimes', 'required'] : ['sometimes', 'nullable'];

        return array_merge($prefix, ['integer', 'exists:departments,id']);
    }

    protected function requiredSuffix(bool $isUpdate): string
    {
        return $isUpdate ? 'tidak boleh kosong.' : 'wajib diisi.';
    }

    /**
     * @return array<string, string>
     */
    protected function relationFieldMessages(string $field, string $label, string $notFoundLabel): array
    {
        return [
            "{$field}.integer" => "{$label} tidak valid.",
            "{$field}.exists" => "{$notFoundLabel} tidak ditemukan.",
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function dateFieldMessages(string $field, string $label, bool $isUpdate, bool $requireIsoFormat = true): array
    {
        $messages = [
            "{$field}.required" => "{$label} {$this->requiredSuffix($isUpdate)}",
            "{$field}.date" => "Format {$label} tidak valid.",
        ];

        if ($requireIsoFormat) {
            $messages["{$field}.date_format"] = "{$label} harus berformat YYYY-MM-DD.";
        }

        return $messages;
    }

    /**
     * @return array<string, string>
     */
    protected function textBoundsMessages(string $field, string $label, ?int $min, int $max, bool $isUpdate): array
    {
        $messages = [
            "{$field}.required" => "{$label} {$this->requiredSuffix($isUpdate)}",
            "{$field}.max" => "{$label} maksimal {$max} karakter.",
        ];

        if ($min !== null) {
            $messages["{$field}.min"] = "{$label} minimal {$min} karakter.";
        }

        return $messages;
    }
}
