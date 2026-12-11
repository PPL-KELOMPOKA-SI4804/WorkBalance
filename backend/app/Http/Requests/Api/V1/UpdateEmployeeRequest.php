<?php

namespace App\Http\Requests\Api\V1;

use App\Models\Employee;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateEmployeeRequest extends FormRequest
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
        /** @var Employee|null $employee */
        $employee = $this->route('employee');
        $employeeId = $employee?->id;
        $userAccountId = $employee?->user_account_id;

        return [
            'employee_code' => [
                'sometimes',
                'required',
                'string',
                'max:50',
                Rule::unique('employees', 'employee_code')->ignore($employeeId),
            ],
            'full_name' => ['sometimes', 'required', 'string', 'max:150'],
            'department_id' => ['sometimes', 'required', 'integer', 'exists:departments,id'],
            'position_id' => ['sometimes', 'required', 'integer', 'exists:positions,id'],
            'employment_type_id' => ['sometimes', 'required', 'integer', 'exists:employment_types,id'],
            'join_date' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'status' => ['sometimes', 'required', 'in:active,inactive'],
            'email' => [
                'nullable',
                'email',
                'max:255',
                Rule::unique('user_accounts', 'email')->ignore($userAccountId),
            ],
            'password' => ['nullable', 'string', 'min:8', 'max:72'],
            'role' => ['sometimes', 'required', 'in:admin,manager,employee'],
        ];
    }

    /**
     * Require an explicit password when provisioning a brand-new user account on update.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                /** @var Employee|null $employee */
                $employee = $this->route('employee');
                if ($employee !== null && $employee->user_account_id === null && filled($this->input('email')) && ! filled($this->input('password'))) {
                    $validator->errors()->add(
                        'password',
                        'Kata sandi wajib diisi minimal 8 karakter saat membuat akun login baru.'
                    );
                }
            },
        ];
    }
}
