<?php

namespace App\Http\Requests\Api\V1\Concerns;

trait HasWellbeingValidationRules
{
    /**
     * @param  array<int, mixed>  $rules
     * @return array<int, mixed>
     */
    private function wellbeingRule(bool $isUpdate, array $rules): array
    {
        return array_merge($isUpdate ? ['sometimes', 'required'] : ['required'], $rules);
    }

    /**
     * @return array<string, mixed>
     */
    protected function workLogRules(bool $isUpdate): array
    {
        $rules = [
            'task_assignment_id' => $isUpdate
                ? ['sometimes', 'nullable', 'integer', 'exists:task_assignments,id']
                : ['nullable', 'integer', 'exists:task_assignments,id'],
            'work_date' => $this->wellbeingRule($isUpdate, ['date', 'date_format:Y-m-d', 'before_or_equal:today']),
            'hours_spent' => $this->wellbeingRule($isUpdate, ['numeric', 'min:0.25', 'max:24']),
            'activity_description' => $this->wellbeingRule($isUpdate, ['string', 'min:5', 'max:2000']),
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
        $reqSuffix = $isUpdate ? 'tidak boleh kosong.' : 'wajib diisi.';

        return [
            'task_assignment_id.integer' => 'Penugasan tugas tidak valid.',
            'task_assignment_id.exists' => 'Penugasan tugas tidak ditemukan.',
            'employee_id.integer' => 'Pegawai yang dipilih tidak valid.',
            'employee_id.exists' => 'Data pegawai tidak ditemukan.',
            'work_date.required' => "Tanggal kerja {$reqSuffix}",
            'work_date.date' => 'Format tanggal kerja tidak valid.',
            'work_date.date_format' => 'Tanggal kerja harus berformat YYYY-MM-DD.',
            'work_date.before_or_equal' => 'Tanggal kerja tidak boleh melebihi hari ini.',
            'hours_spent.required' => "Durasi jam kerja aktual {$reqSuffix}",
            'hours_spent.numeric' => 'Durasi jam kerja aktual harus berupa angka.',
            'hours_spent.min' => 'Durasi jam kerja aktual minimal 0.25 jam (15 menit).',
            'hours_spent.max' => 'Durasi jam kerja aktual maksimal 24 jam per catatan.',
            'activity_description.required' => "Deskripsi aktivitas kerja {$reqSuffix}",
            'activity_description.min' => 'Deskripsi aktivitas kerja minimal 5 karakter.',
            'activity_description.max' => 'Deskripsi aktivitas kerja maksimal 2000 karakter.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function safetyIncidentRules(bool $isUpdate): array
    {
        $rules = [
            'incident_date' => $this->wellbeingRule($isUpdate, ['date', 'date_format:Y-m-d', 'before_or_equal:today']),
            'location' => $this->wellbeingRule($isUpdate, ['string', 'min:3', 'max:150']),
            'severity' => $this->wellbeingRule($isUpdate, ['in:minor,moderate,severe']),
            'description' => $this->wellbeingRule($isUpdate, ['string', 'min:10', 'max:2000']),
            'department_id' => $isUpdate
                ? ['sometimes', 'required', 'integer', 'exists:departments,id']
                : ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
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
        $reqSuffix = $isUpdate ? 'tidak boleh kosong.' : 'wajib diisi.';

        return [
            'incident_date.required' => "Tanggal kejadian insiden K3 {$reqSuffix}",
            'incident_date.date' => 'Format tanggal kejadian tidak valid.',
            'incident_date.date_format' => 'Tanggal kejadian harus berformat YYYY-MM-DD.',
            'incident_date.before_or_equal' => 'Tanggal kejadian tidak boleh melebihi tanggal hari ini.',
            'location.required' => "Lokasi kejadian insiden K3 {$reqSuffix}",
            'location.min' => 'Lokasi kejadian minimal 3 karakter.',
            'location.max' => 'Lokasi kejadian maksimal 150 karakter.',
            'severity.required' => $isUpdate ? 'Tingkat keparahan insiden K3 tidak boleh kosong.' : 'Tingkat keparahan insiden K3 wajib dipilih.',
            'severity.in' => 'Tingkat keparahan harus bernilai minor, moderate, atau severe.',
            'description.required' => "Deskripsi kronologi insiden K3 {$reqSuffix}",
            'description.min' => $isUpdate ? 'Deskripsi kronologi minimal 10 karakter.' : 'Deskripsi kronologi minimal 10 karakter agar mudah ditindaklanjuti.',
            'description.max' => 'Deskripsi kronologi maksimal 2000 karakter.',
            'department_id.required' => 'Departemen wajib dipilih.',
            'department_id.integer' => 'Departemen terkait tidak valid.',
            'department_id.exists' => 'Departemen terkait tidak ditemukan.',
            'status.required' => 'Status penanganan insiden K3 tidak boleh kosong.',
            'status.in' => 'Status penanganan harus bernilai reported, investigating, atau resolved.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function workplaceIssueRules(bool $isUpdate): array
    {
        $rules = [
            'category' => $this->wellbeingRule($isUpdate, ['string', 'max:100']),
            'description' => $this->wellbeingRule($isUpdate, ['string', 'min:10', 'max:2000']),
            'department_id' => $isUpdate
                ? ['sometimes', 'required', 'integer', 'exists:departments,id']
                : ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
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
        $reqSuffix = $isUpdate ? 'tidak boleh kosong.' : 'wajib diisi.';

        return [
            'category.required' => "Kategori permasalahan {$reqSuffix}",
            'category.max' => 'Kategori permasalahan maksimal 100 karakter.',
            'description.required' => "Deskripsi permasalahan {$reqSuffix}",
            'description.min' => $isUpdate ? 'Deskripsi permasalahan minimal 10 karakter.' : 'Deskripsi permasalahan minimal 10 karakter agar mudah ditindaklanjuti.',
            'description.max' => 'Deskripsi permasalahan maksimal 2000 karakter.',
            'department_id.required' => 'Departemen wajib dipilih.',
            'department_id.integer' => 'Departemen tujuan tidak valid.',
            'department_id.exists' => 'Departemen tujuan tidak ditemukan.',
            'status.in' => 'Status penanganan harus bernilai open, in_progress, atau resolved.',
            'resolution_notes.max' => 'Catatan tindak lanjut maksimal 2000 karakter.',
        ];
    }
}
