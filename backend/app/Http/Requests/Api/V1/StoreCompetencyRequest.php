<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StoreCompetencyRequest extends FormRequest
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
            'name' => ['required', 'string', 'min:2', 'max:150', 'unique:competencies,name'],
            'category' => ['required', 'string', 'min:2', 'max:100'],
            'description' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama kompetensi wajib diisi.',
            'name.min' => 'Nama kompetensi minimal 2 karakter.',
            'name.max' => 'Nama kompetensi maksimal 150 karakter.',
            'name.unique' => 'Nama kompetensi sudah terdaftar.',
            'category.required' => 'Kategori kompetensi wajib diisi.',
            'category.min' => 'Kategori kompetensi minimal 2 karakter.',
            'category.max' => 'Kategori kompetensi maksimal 100 karakter.',
            'description.max' => 'Deskripsi kompetensi maksimal 1000 karakter.',
        ];
    }
}
