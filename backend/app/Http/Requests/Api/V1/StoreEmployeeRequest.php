<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\Api\V1\Concerns\HasOrganizationValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class StoreEmployeeRequest extends FormRequest
{
    use HasOrganizationValidationRules;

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
        return $this->employeeRules(false);
    }
}
