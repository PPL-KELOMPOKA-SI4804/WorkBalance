<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\Api\V1\Concerns\HasOrganizationValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class CalculateWorkloadRiskRequest extends FormRequest
{
    use HasOrganizationValidationRules;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'period_week' => ['sometimes', 'nullable', 'string', 'regex:/^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/'],
            'period_month' => ['sometimes', 'nullable', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'department_id' => ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
            'employee_id' => ['sometimes', 'nullable', 'integer', 'exists:employees,id'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return array_merge($this->periodFilterMessages('2026-11'), [
            'period_week.regex' => 'Format minggu periode harus YYYY-Www (contoh: 2026-W47).',
            'employee_id.integer' => 'Pegawai yang dipilih tidak valid.',
            'employee_id.exists' => 'Data pegawai tidak ditemukan.',
        ]);
    }
}
