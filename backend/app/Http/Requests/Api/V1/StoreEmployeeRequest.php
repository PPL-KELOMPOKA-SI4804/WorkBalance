<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StoreEmployeeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        foreach (['employee_code', 'full_name', 'join_date', 'status', 'role'] as $field) {
            if ($this->has($field) && is_string($this->input($field))) {
                $normalized[$field] = trim($this->input($field));
            }
        }

        if ($this->has('email')) {
            $email = $this->input('email');
            if (is_string($email)) {
                $trimmed = strtolower(trim($email));
                $normalized['email'] = $trimmed === '' ? null : $trimmed;
            }
        }

        if ($this->has('password') && is_string($this->input('password')) && trim($this->input('password')) === '') {
            $normalized['password'] = null;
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
            'employee_code' => ['required', 'string', 'max:50', 'unique:employees,employee_code'],
            'full_name' => ['required', 'string', 'max:150'],
            'department_id' => ['required', 'integer', 'exists:departments,id'],
            'position_id' => ['required', 'integer', 'exists:positions,id'],
            'employment_type_id' => ['required', 'integer', 'exists:employment_types,id'],
            'join_date' => ['required', 'date_format:Y-m-d'],
            'status' => ['sometimes', 'in:active,inactive'],
            'email' => ['nullable', 'email', 'max:255', 'unique:user_accounts,email'],
            'password' => ['nullable', 'required_with:email', 'string', 'min:8', 'max:72'],
            'role' => ['sometimes', 'in:admin,manager,employee'],
        ];
    }
}
