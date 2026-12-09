<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSafetyIncidentRequest extends FormRequest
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
            'incident_date' => ['sometimes', 'required', 'date', 'date_format:Y-m-d', 'before_or_equal:today'],
            'location' => ['sometimes', 'required', 'string', 'min:3', 'max:150'],
            'severity' => ['sometimes', 'required', 'in:minor,moderate,severe'],
            'description' => ['sometimes', 'required', 'string', 'min:10', 'max:2000'],
            'department_id' => ['sometimes', 'required', 'integer', 'exists:departments,id'],
            'status' => ['sometimes', 'required', 'in:reported,investigating,resolved'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'incident_date.required' => 'Tanggal kejadian insiden K3 tidak boleh kosong.',
            'incident_date.date' => 'Format tanggal kejadian tidak valid.',
            'incident_date.date_format' => 'Tanggal kejadian harus berformat YYYY-MM-DD.',
            'incident_date.before_or_equal' => 'Tanggal kejadian tidak boleh melebihi tanggal hari ini.',
            'location.required' => 'Lokasi kejadian insiden K3 tidak boleh kosong.',
            'location.min' => 'Lokasi kejadian minimal 3 karakter.',
            'location.max' => 'Lokasi kejadian maksimal 150 karakter.',
            'severity.required' => 'Tingkat keparahan insiden K3 tidak boleh kosong.',
            'severity.in' => 'Tingkat keparahan harus bernilai minor, moderate, atau severe.',
            'description.required' => 'Deskripsi kronologi insiden K3 tidak boleh kosong.',
            'description.min' => 'Deskripsi kronologi minimal 10 karakter.',
            'description.max' => 'Deskripsi kronologi maksimal 2000 karakter.',
            'department_id.required' => 'Departemen wajib dipilih.',
            'department_id.exists' => 'Departemen terkait tidak ditemukan.',
            'status.required' => 'Status penanganan insiden K3 tidak boleh kosong.',
            'status.in' => 'Status penanganan harus bernilai reported, investigating, atau resolved.',
        ];
    }
}
