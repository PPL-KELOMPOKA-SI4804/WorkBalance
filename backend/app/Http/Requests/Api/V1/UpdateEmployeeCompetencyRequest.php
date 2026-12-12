<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class UpdateEmployeeCompetencyRequest extends FormRequest
{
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
            'employee_id' => ['sometimes', 'required', 'integer', 'exists:employees,id'],
            'competency_id' => ['sometimes', 'required', 'integer', 'exists:competencies,id'],
            'current_level' => ['sometimes', 'required', 'integer', 'min:1', 'max:5'],
            'target_level' => ['sometimes', 'required', 'integer', 'min:1', 'max:5'],
            'last_assessed_at' => ['sometimes', 'nullable', 'date'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'employee_id.required' => 'Pegawai tidak boleh kosong.',
            'employee_id.integer' => 'Pegawai yang dipilih tidak valid.',
            'employee_id.exists' => 'Data pegawai tidak ditemukan.',
            'competency_id.required' => 'Kompetensi tidak boleh kosong.',
            'competency_id.integer' => 'Kompetensi yang dipilih tidak valid.',
            'competency_id.exists' => 'Data kompetensi tidak ditemukan.',
            'current_level.required' => 'Level kompetensi saat ini tidak boleh kosong.',
            'current_level.integer' => 'Level kompetensi saat ini harus berupa bilangan bulat.',
            'current_level.min' => 'Level kompetensi saat ini minimal 1.',
            'current_level.max' => 'Level kompetensi saat ini maksimal 5.',
            'target_level.required' => 'Level target kompetensi tidak boleh kosong.',
            'target_level.integer' => 'Level target kompetensi harus berupa bilangan bulat.',
            'target_level.min' => 'Level target kompetensi minimal 1.',
            'target_level.max' => 'Level target kompetensi maksimal 5.',
            'last_assessed_at.date' => 'Format tanggal penilaian kompetensi tidak valid.',
        ];
    }
}
