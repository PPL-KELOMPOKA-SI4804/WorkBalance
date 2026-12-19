<?php

namespace App\Http\Requests\Api\V1\Concerns;

trait HasWellbeingValidationRules
{
    use HasSharedValidationPrimitives;

    /**
     * @return array<string, mixed>
     */
    protected function workLogRules(bool $isUpdate): array
    {
        $rules = [
            'task_assignment_id' => $isUpdate
                ? ['sometimes', 'nullable', 'integer', 'exists:task_assignments,id']
                : ['nullable', 'integer', 'exists:task_assignments,id'],
            'work_date' => $this->requiredFieldRule($isUpdate, ['date', 'date_format:Y-m-d', 'before_or_equal:today']),
            'hours_spent' => $this->requiredFieldRule($isUpdate, ['numeric', 'min:0.25', 'max:24']),
            'activity_description' => $this->requiredFieldRule($isUpdate, ['string', 'min:5', 'max:2000']),
        ];
        if (! $isUpdate) {
            $rules['employee_id'] = ['sometimes', 'nullable', 'integer', 'exists:employees,id'];
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    protected function workLogMessages(bool $isUpdate): array
    {
        return array_merge(
            $this->relationFieldMessages('task_assignment_id', 'Penugasan tugas', 'Penugasan tugas'),
            $this->relationFieldMessages('employee_id', 'Pegawai yang dipilih', 'Data pegawai'),
            $this->dateFieldMessages('work_date', 'Tanggal kerja', $isUpdate),
            [
                'work_date.before_or_equal' => 'Tanggal kerja tidak boleh melebihi hari ini.',
                'hours_spent.required' => "Durasi jam kerja aktual {$this->requiredSuffix($isUpdate)}",
                'hours_spent.numeric' => 'Durasi jam kerja aktual harus berupa angka.',
                'hours_spent.min' => 'Durasi jam kerja aktual minimal 0.25 jam (15 menit).',
                'hours_spent.max' => 'Durasi jam kerja aktual maksimal 24 jam per catatan.',
            ],
            $this->textBoundsMessages('activity_description', 'Deskripsi aktivitas kerja', 5, 2000, $isUpdate),
        );
    }

    /**
     * @return array<string, mixed>
     */
    protected function safetyIncidentRules(bool $isUpdate): array
    {
        $rules = [
            'incident_date' => $this->requiredFieldRule($isUpdate, ['date', 'date_format:Y-m-d', 'before_or_equal:today']),
            'location' => $this->requiredFieldRule($isUpdate, ['string', 'min:3', 'max:150']),
            'severity' => $this->requiredFieldRule($isUpdate, ['in:minor,moderate,severe']),
            'description' => $this->requiredFieldRule($isUpdate, ['string', 'min:10', 'max:2000']),
            'department_id' => $this->optionalDepartmentFieldRule($isUpdate),
        ];
        if ($isUpdate) {
            $rules['status'] = ['sometimes', 'required', 'in:reported,investigating,resolved'];
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    protected function safetyIncidentMessages(bool $isUpdate): array
    {
        return array_merge(
            $this->dateFieldMessages('incident_date', 'Tanggal kejadian insiden K3', $isUpdate),
            ['incident_date.before_or_equal' => 'Tanggal kejadian tidak boleh melebihi tanggal hari ini.'],
            $this->textBoundsMessages('location', 'Lokasi kejadian', 3, 150, $isUpdate),
            [
                'severity.required' => $isUpdate ? 'Tingkat keparahan insiden K3 tidak boleh kosong.' : 'Tingkat keparahan insiden K3 wajib dipilih.',
                'severity.in' => 'Tingkat keparahan harus bernilai minor, moderate, atau severe.',
                'department_id.required' => 'Departemen wajib dipilih.',
                'status.required' => 'Status penanganan insiden K3 tidak boleh kosong.',
                'status.in' => 'Status penanganan harus bernilai reported, investigating, atau resolved.',
            ],
            $this->textBoundsMessages('description', 'Deskripsi kronologi', 10, 2000, $isUpdate),
            $this->relationFieldMessages('department_id', 'Departemen terkait', 'Departemen terkait'),
        );
    }

    /**
     * @return array<string, mixed>
     */
    protected function workplaceIssueRules(bool $isUpdate): array
    {
        $rules = [
            'category' => $this->requiredFieldRule($isUpdate, ['string', 'max:100']),
            'description' => $this->requiredFieldRule($isUpdate, ['string', 'min:10', 'max:2000']),
            'department_id' => $this->optionalDepartmentFieldRule($isUpdate),
        ];
        if ($isUpdate) {
            $rules['status'] = ['sometimes', 'required', 'in:open,in_progress,resolved'];
            $rules['resolution_notes'] = ['sometimes', 'nullable', 'string', 'max:2000'];
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    protected function workplaceIssueMessages(bool $isUpdate): array
    {
        return array_merge(
            $this->textBoundsMessages('category', 'Kategori permasalahan', null, 100, $isUpdate),
            $this->textBoundsMessages('description', 'Deskripsi permasalahan', 10, 2000, $isUpdate),
            ['department_id.required' => 'Departemen wajib dipilih.'],
            $this->relationFieldMessages('department_id', 'Departemen tujuan', 'Departemen tujuan'),
            [
                'status.in' => 'Status penanganan harus bernilai open, in_progress, atau resolved.',
                'resolution_notes.max' => 'Catatan tindak lanjut maksimal 2000 karakter.',
            ],
        );
    }
}
