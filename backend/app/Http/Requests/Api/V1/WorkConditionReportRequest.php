<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\Api\V1\Concerns\HasOrganizationValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class WorkConditionReportRequest extends FormRequest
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
            'period_month' => ['nullable', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
            'format' => ['nullable', 'in:json,csv'],
            'include_employee_risks' => ['nullable', 'boolean'],
            'include_safety_summary' => ['nullable', 'boolean'],
            'include_competency_summary' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return array_merge($this->periodFilterMessages('2026-12'), [
            'period_month.regex' => 'Format periode bulan harus YYYY-MM (contoh: 2026-12).',
            'format.in' => 'Format laporan harus bernilai json atau csv.',
            'include_employee_risks.boolean' => 'Opsi sorotan risiko pegawai harus bernilai boolean.',
            'include_safety_summary.boolean' => 'Opsi ringkasan K3 harus bernilai boolean.',
            'include_competency_summary.boolean' => 'Opsi ringkasan kompetensi harus bernilai boolean.',
            'notes.max' => 'Catatan eksekutif maksimal 1000 karakter.',
        ]);
    }
}
