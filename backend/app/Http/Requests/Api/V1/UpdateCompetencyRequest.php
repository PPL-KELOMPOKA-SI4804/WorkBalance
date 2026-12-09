<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCompetencyRequest extends FormRequest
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
        $competencyId = $this->route('competency')?->id;

        return [
            'name' => [
                'sometimes',
                'required',
                'string',
                'min:2',
                'max:150',
                Rule::unique('competencies', 'name')->ignore($competencyId),
            ],
            'category' => ['sometimes', 'required', 'string', 'min:2', 'max:100'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama kompetensi tidak boleh kosong.',
            'name.min' => 'Nama kompetensi minimal 2 karakter.',
            'name.max' => 'Nama kompetensi maksimal 150 karakter.',
            'name.unique' => 'Nama kompetensi sudah digunakan.',
            'category.required' => 'Kategori kompetensi tidak boleh kosong.',
            'category.min' => 'Kategori kompetensi minimal 2 karakter.',
            'category.max' => 'Kategori kompetensi maksimal 100 karakter.',
            'description.max' => 'Deskripsi kompetensi maksimal 1000 karakter.',
        ];
    }
}
