<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class UpdateImprovementActionRequest extends FormRequest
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
            'department_id' => ['sometimes', 'integer', 'exists:departments,id'],
            'pic_employee_id' => ['sometimes', 'integer', 'exists:employees,id'],
            'title' => ['sometimes', 'string', 'min:3', 'max:255'],
            'action_plan' => ['sometimes', 'string', 'min:5', 'max:3000'],
            'due_date' => ['sometimes', 'date_format:Y-m-d'],
            'status' => ['sometimes', 'string', 'in:planned,in_progress,completed,cancelled'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'department_id.exists' => 'Departemen tidak ditemukan.',
            'pic_employee_id.exists' => 'Pegawai PIC tidak ditemukan.',
            'title.min' => 'Judul rencana minimal 3 karakter.',
            'title.max' => 'Judul rencana maksimal 255 karakter.',
            'action_plan.min' => 'Uraian rencana tindakan minimal 5 karakter.',
            'due_date.date_format' => 'Format tenggat waktu harus YYYY-MM-DD.',
            'status.in' => 'Status tindak lanjut harus planned, in_progress, completed, atau cancelled.',
        ];
    }
}
