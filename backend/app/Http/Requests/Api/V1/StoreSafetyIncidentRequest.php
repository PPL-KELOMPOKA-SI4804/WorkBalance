<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StoreSafetyIncidentRequest extends FormRequest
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
            'incident_date' => ['required', 'date', 'date_format:Y-m-d', 'before_or_equal:today'],
            'location' => ['required', 'string', 'min:3', 'max:150'],
            'severity' => ['required', 'in:minor,moderate,severe'],
            'description' => ['required', 'string', 'min:10', 'max:2000'],
            'department_id' => ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'incident_date.required' => 'Tanggal kejadian insiden K3 wajib diisi.',
            'incident_date.date' => 'Format tanggal kejadian tidak valid.',
            'incident_date.date_format' => 'Tanggal kejadian harus berformat YYYY-MM-DD.',
            'incident_date.before_or_equal' => 'Tanggal kejadian tidak boleh melebihi tanggal hari ini.',
            'location.required' => 'Lokasi kejadian insiden K3 wajib diisi.',
            'location.min' => 'Lokasi kejadian minimal 3 karakter.',
            'location.max' => 'Lokasi kejadian maksimal 150 karakter.',
            'severity.required' => 'Tingkat keparahan insiden K3 wajib dipilih.',
            'severity.in' => 'Tingkat keparahan harus bernilai minor, moderate, atau severe.',
            'description.required' => 'Deskripsi kronologi insiden K3 wajib diisi.',
            'description.min' => 'Deskripsi kronologi minimal 10 karakter agar mudah ditindaklanjuti.',
            'description.max' => 'Deskripsi kronologi maksimal 2000 karakter.',
            'department_id.integer' => 'Departemen terkait tidak valid.',
            'department_id.exists' => 'Departemen terkait tidak ditemukan.',
        ];
    }
}
