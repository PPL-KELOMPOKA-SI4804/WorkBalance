<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StoreImprovementActionRequest extends FormRequest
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
            'recommendation_id' => ['sometimes', 'nullable', 'integer', 'exists:recommendations,id'],
            'department_id' => ['required', 'integer', 'exists:departments,id'],
            'pic_employee_id' => ['required', 'integer', 'exists:employees,id'],
            'title' => ['required', 'string', 'min:3', 'max:255'],
            'action_plan' => ['required', 'string', 'min:5', 'max:3000'],
            'due_date' => ['required', 'date_format:Y-m-d'],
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
            'status.in' => 'Status awal harus planned, in_progress, completed, atau cancelled.',
        ];
    }
}
