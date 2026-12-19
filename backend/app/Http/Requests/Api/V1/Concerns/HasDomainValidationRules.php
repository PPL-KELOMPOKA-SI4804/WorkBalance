<?php

namespace App\Http\Requests\Api\V1\Concerns;

use Illuminate\Validation\Rule;

trait HasDomainValidationRules
{
    /**
     * @param  array<int, mixed>  $baseRules
     * @return array<int, mixed>
     */
    protected function withPrefix(bool $isUpdate, array $baseRules): array
    {
        return $isUpdate ? array_merge(['sometimes'], $baseRules) : $baseRules;
    }

    /**
     * @return array<string, mixed>
     */
    protected function competencyRules(bool $isUpdate, ?int $ignoreId = null): array
    {
        $nameRules = $this->withPrefix($isUpdate, ['required', 'string', 'min:2', 'max:150']);
        $nameRules[] = $ignoreId !== null
            ? Rule::unique('competencies', 'name')->ignore($ignoreId)
            : 'unique:competencies,name';

        return [
            'name' => $nameRules,
            'category' => $this->withPrefix($isUpdate, ['required', 'string', 'min:2', 'max:100']),
            'description' => $isUpdate ? ['sometimes', 'nullable', 'string', 'max:1000'] : ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function competencyMessages(bool $isUpdate): array
    {
        $reqSuffix = $isUpdate ? 'tidak boleh kosong.' : 'wajib diisi.';

        return [
            'name.required' => "Nama kompetensi {$reqSuffix}",
            'name.min' => 'Nama kompetensi minimal 2 karakter.',
            'name.max' => 'Nama kompetensi maksimal 150 karakter.',
            'name.unique' => $isUpdate ? 'Nama kompetensi sudah digunakan.' : 'Nama kompetensi sudah terdaftar.',
            'category.required' => "Kategori kompetensi {$reqSuffix}",
            'category.min' => 'Kategori kompetensi minimal 2 karakter.',
            'category.max' => 'Kategori kompetensi maksimal 100 karakter.',
            'description.max' => 'Deskripsi kompetensi maksimal 1000 karakter.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function employeeCompetencyRules(bool $isUpdate): array
    {
        $empRule = $isUpdate ? ['sometimes', 'required'] : ['sometimes', 'nullable'];

        return [
            'employee_id' => array_merge($empRule, ['integer', 'exists:employees,id']),
            'competency_id' => $this->withPrefix($isUpdate, ['required', 'integer', 'exists:competencies,id']),
            'current_level' => $this->withPrefix($isUpdate, ['required', 'integer', 'min:1', 'max:5']),
            'target_level' => $this->withPrefix($isUpdate, ['required', 'integer', 'min:1', 'max:5']),
            'last_assessed_at' => $isUpdate ? ['sometimes', 'nullable', 'date'] : ['nullable', 'date'],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function employeeCompetencyMessages(bool $isUpdate): array
    {
        $reqSuffix = $isUpdate ? 'tidak boleh kosong.' : 'wajib diisi.';
        $selectSuffix = $isUpdate ? 'tidak boleh kosong.' : 'wajib dipilih.';

        return [
            'employee_id.required' => 'Pegawai tidak boleh kosong.',
            'employee_id.integer' => 'Pegawai yang dipilih tidak valid.',
            'employee_id.exists' => 'Data pegawai tidak ditemukan.',
            'competency_id.required' => "Kompetensi {$selectSuffix}",
            'competency_id.integer' => 'Kompetensi yang dipilih tidak valid.',
            'competency_id.exists' => 'Data kompetensi tidak ditemukan.',
            'current_level.required' => "Level kompetensi saat ini {$reqSuffix}",
            'current_level.integer' => 'Level kompetensi saat ini harus berupa bilangan bulat.',
            'current_level.min' => 'Level kompetensi saat ini minimal 1.',
            'current_level.max' => 'Level kompetensi saat ini maksimal 5.',
            'target_level.required' => "Level target kompetensi {$reqSuffix}",
            'target_level.integer' => 'Level target kompetensi harus berupa bilangan bulat.',
            'target_level.min' => 'Level target kompetensi minimal 1.',
            'target_level.max' => 'Level target kompetensi maksimal 5.',
            'last_assessed_at.date' => 'Format tanggal penilaian kompetensi tidak valid.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function improvementActionRules(bool $isUpdate): array
    {
        $req = fn (array $rules): array => $isUpdate ? ['sometimes', ...$rules] : ['required', ...$rules];
        $rules = [
            'department_id' => $req(['integer', 'exists:departments,id']),
            'pic_employee_id' => $req(['integer', 'exists:employees,id']),
            'title' => $req(['string', 'min:3', 'max:255']),
            'action_plan' => $req(['string', 'min:5', 'max:3000']),
            'due_date' => $req(['date_format:Y-m-d']),
            'status' => ['sometimes', 'string', 'in:planned,in_progress,completed,cancelled'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ];
        if (! $isUpdate) {
            $rules['recommendation_id'] = ['sometimes', 'nullable', 'integer', 'exists:recommendations,id'];
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    protected function improvementActionMessages(bool $isUpdate): array
    {
        return [
            'recommendation_id.exists' => 'Rekomendasi yang dirujuk tidak ditemukan.',
            'department_id.required' => 'Departemen penanggung jawab wajib dipilih.',
            'department_id.exists' => 'Departemen tidak ditemukan.',
            'pic_employee_id.required' => 'Pegawai penanggung jawab (PIC) wajib dipilih.',
            'pic_employee_id.exists' => 'Pegawai PIC tidak ditemukan.',
            'title.required' => 'Judul rencana tindak lanjut wajib diisi.',
            'title.min' => 'Judul rencana minimal 3 karakter.',
            'title.max' => 'Judul rencana maksimal 255 karakter.',
            'action_plan.required' => 'Uraian rencana tindakan wajib diisi.',
            'action_plan.min' => 'Uraian rencana tindakan minimal 5 karakter.',
            'due_date.required' => 'Tenggat waktu tindak lanjut wajib diisi.',
            'due_date.date_format' => 'Format tenggat waktu harus YYYY-MM-DD.',
            'status.in' => $isUpdate
                ? 'Status tindak lanjut harus planned, in_progress, completed, atau cancelled.'
                : 'Status awal harus planned, in_progress, completed, atau cancelled.',
        ];
    }
}
