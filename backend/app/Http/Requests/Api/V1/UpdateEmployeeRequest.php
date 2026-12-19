<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\Api\V1\Concerns\HasOrganizationValidationRules;
use App\Models\Employee;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateEmployeeRequest extends FormRequest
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
        /** @var Employee|null $employee */
        $employee = $this->route('employee');

        return $this->employeeRules(true, $employee?->id, $employee?->user_account_id);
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
