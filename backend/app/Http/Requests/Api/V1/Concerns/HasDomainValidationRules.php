<?php

namespace App\Http\Requests\Api\V1\Concerns;

trait HasDomainValidationRules
{
    use HasSharedValidationPrimitives;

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
        $nameRules[] = $this->uniqueFieldRule('competencies', 'name', $ignoreId);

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
        return array_merge(
            $this->textBoundsMessages('name', 'Nama kompetensi', 2, 150, $isUpdate),
            ['name.unique' => $isUpdate ? 'Nama kompetensi sudah digunakan.' : 'Nama kompetensi sudah terdaftar.'],
            $this->textBoundsMessages('category', 'Kategori kompetensi', 2, 100, $isUpdate),
            ['description.max' => 'Deskripsi kompetensi maksimal 1000 karakter.'],
        );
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
        $selectSuffix = $isUpdate ? 'tidak boleh kosong.' : 'wajib dipilih.';

        return array_merge(
            ['employee_id.required' => 'Pegawai tidak boleh kosong.'],
            $this->relationFieldMessages('employee_id', 'Pegawai yang dipilih', 'Data pegawai'),
            ['competency_id.required' => "Kompetensi {$selectSuffix}"],
            $this->relationFieldMessages('competency_id', 'Kompetensi yang dipilih', 'Data kompetensi'),
            $this->levelBoundsMessages('current_level', 'Level kompetensi saat ini', $isUpdate),
            $this->levelBoundsMessages('target_level', 'Level target kompetensi', $isUpdate),
            ['last_assessed_at.date' => 'Format tanggal penilaian kompetensi tidak valid.'],
        );
    }

    /**
     * @return array<string, string>
     */
    private function levelBoundsMessages(string $field, string $label, bool $isUpdate): array
    {
        return [
            "{$field}.required" => "{$label} {$this->requiredSuffix($isUpdate)}",
            "{$field}.integer" => "{$label} harus berupa bilangan bulat.",
            "{$field}.min" => "{$label} minimal 1.",
            "{$field}.max" => "{$label} maksimal 5.",
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function improvementActionRules(bool $isUpdate): array
    {
        $rules = [
            'department_id' => $this->withPrefix($isUpdate, ['required', 'integer', 'exists:departments,id']),
            'pic_employee_id' => $this->withPrefix($isUpdate, ['required', 'integer', 'exists:employees,id']),
            'title' => $this->withPrefix($isUpdate, ['required', 'string', 'min:3', 'max:255']),
            'action_plan' => $this->withPrefix($isUpdate, ['required', 'string', 'min:5', 'max:3000']),
            'due_date' => $this->withPrefix($isUpdate, ['required', 'date_format:Y-m-d']),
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
        return array_merge(
            ['recommendation_id.exists' => 'Rekomendasi yang dirujuk tidak ditemukan.'],
            ['department_id.required' => 'Departemen penanggung jawab wajib dipilih.', 'department_id.exists' => 'Departemen tidak ditemukan.'],
            ['pic_employee_id.required' => 'Pegawai penanggung jawab (PIC) wajib dipilih.', 'pic_employee_id.exists' => 'Pegawai PIC tidak ditemukan.'],
            $this->textBoundsMessages('title', 'Judul rencana', 3, 255, $isUpdate),
            $this->textBoundsMessages('action_plan', 'Uraian rencana tindakan', 5, 3000, $isUpdate),
            [
                'due_date.required' => 'Tenggat waktu tindak lanjut wajib diisi.',
                'due_date.date_format' => 'Format tenggat waktu harus YYYY-MM-DD.',
                'status.in' => $isUpdate
                    ? 'Status tindak lanjut harus planned, in_progress, completed, atau cancelled.'
                    : 'Status awal harus planned, in_progress, completed, atau cancelled.',
            ],
        );
    }
}
