<?php

namespace App\Http\Requests\Api\V1\Concerns;

use Illuminate\Validation\Rule;

trait HasOrganizationValidationRules
{
    /**
     * @return array<string, mixed>
     */
    protected function departmentRules(bool $isUpdate, ?int $ignoreId = null): array
    {
        $codeRules = $isUpdate ? ['sometimes', 'required', 'string', 'max:30'] : ['required', 'string', 'max:30'];
        $codeRules[] = $ignoreId !== null ? Rule::unique('departments', 'code')->ignore($ignoreId) : 'unique:departments,code';

        return [
            'code' => $codeRules,
            'name' => $isUpdate ? ['sometimes', 'required', 'string', 'max:150'] : ['required', 'string', 'max:150'],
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
    protected function departmentMessages(): array
    {
        return [
            'manager_id.exists' => 'Manajer departemen harus merupakan pegawai berstatus aktif.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function employeeRules(bool $isUpdate, ?int $employeeId = null, ?int $userAccountId = null): array
    {
        $req = fn (array $rules): array => $isUpdate ? ['sometimes', 'required', ...$rules] : ['required', ...$rules];

        $codeRule = $employeeId !== null ? Rule::unique('employees', 'employee_code')->ignore($employeeId) : 'unique:employees,employee_code';
        $emailUnique = $userAccountId !== null ? Rule::unique('user_accounts', 'email')->ignore($userAccountId) : 'unique:user_accounts,email';

        return [
            'employee_code' => $req(['string', 'max:50', $codeRule]),
            'full_name' => $req(['string', 'max:150']),
            'department_id' => $req(['integer', 'exists:departments,id']),
            'position_id' => $req(['integer', 'exists:positions,id']),
            'employment_type_id' => $req(['integer', 'exists:employment_types,id']),
            'join_date' => $req(['date_format:Y-m-d']),
            'status' => $isUpdate ? ['sometimes', 'required', 'in:active,inactive'] : ['sometimes', 'in:active,inactive'],
            'email' => ['nullable', 'email', 'max:255', $emailUnique],
            'password' => $isUpdate
                ? ['nullable', 'string', 'min:8', 'max:72']
                : ['nullable', 'required_with:email', 'string', 'min:8', 'max:72'],
            'role' => $isUpdate ? ['sometimes', 'required', 'in:admin,manager,employee'] : ['sometimes', 'in:admin,manager,employee'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function employmentTypeRules(bool $isUpdate, ?int $ignoreId = null): array
    {
        $req = fn (array $rules): array => $isUpdate ? ['sometimes', 'required', ...$rules] : ['required', ...$rules];
        $uniqueName = $ignoreId !== null ? Rule::unique('employment_types', 'name')->ignore($ignoreId) : 'unique:employment_types,name';

        return [
            'name' => $req(['string', 'max:100', $uniqueName]),
            'work_days_per_week' => $req(['integer', 'in:5,6']),
            'normal_weekly_hours' => $req(['integer', 'min:1', 'max:80']),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function positionRules(bool $isUpdate, ?int $ignoreId = null): array
    {
        $req = fn (array $rules): array => $isUpdate ? ['sometimes', 'required', ...$rules] : ['required', ...$rules];
        $uniqueTitle = $ignoreId !== null ? Rule::unique('positions', 'title')->ignore($ignoreId) : 'unique:positions,title';

        return [
            'title' => $req(['string', 'max:150', $uniqueTitle]),
            'level' => $req(['string', 'max:50']),
            'description' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function taskRules(bool $isUpdate): array
    {
        $req = fn (array $rules): array => $isUpdate ? ['sometimes', 'required', ...$rules] : ['required', ...$rules];
        $rules = [
            'department_id' => $req(['integer', 'exists:departments,id']),
            'title' => $req(['string', 'max:200']),
            'description' => ['nullable', 'string', 'max:2000'],
            'estimated_hours' => $req(['numeric', 'min:0.5', 'max:500']),
            'priority' => $req(['in:low,medium,high,critical']),
            'due_date' => $req(['date']),
            'status' => $isUpdate ? ['sometimes', 'required', 'in:open,in_progress,completed,cancelled'] : ['sometimes', 'in:open,in_progress,completed,cancelled'],
        ];
        if (! $isUpdate) {
            $rules['created_by'] = ['sometimes', 'nullable', 'integer', 'exists:employees,id'];
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    protected function periodFilterMessages(string $monthExample = '2026-11'): array
    {
        return [
            'period_month.regex' => "Format bulan periode harus YYYY-MM (contoh: {$monthExample}).",
            'department_id.integer' => 'Departemen yang dipilih tidak valid.',
            'department_id.exists' => 'Departemen tidak ditemukan.',
        ];
    }
}
