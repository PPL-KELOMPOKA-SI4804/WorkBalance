<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreDepartmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        if ($this->has('code') && is_string($this->input('code'))) {
            $normalized['code'] = trim($this->input('code'));
        }

        if ($this->has('name') && is_string($this->input('name'))) {
            $cleaned = preg_replace('/\s+/', ' ', trim($this->input('name')));
            $normalized['name'] = $cleaned ?? trim($this->input('name'));
        }

        if ($this->has('description') && is_string($this->input('description'))) {
            $trimmed = trim($this->input('description'));
            $normalized['description'] = $trimmed === '' ? null : $trimmed;
        }

        if ($this->has('manager_id') && is_string($this->input('manager_id')) && trim($this->input('manager_id')) === '') {
            $normalized['manager_id'] = null;
        }

        if ($normalized !== []) {
            $this->merge($normalized);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'max:30', 'unique:departments,code'],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
            'manager_id' => [
                'nullable',
                'integer',
                Rule::exists('employees', 'id')->where('status', 'active'),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'manager_id.exists' => 'Manajer departemen harus merupakan pegawai berstatus aktif.',
        ];
    }
}
