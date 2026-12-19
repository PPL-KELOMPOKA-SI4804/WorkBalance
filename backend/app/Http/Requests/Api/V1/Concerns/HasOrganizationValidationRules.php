<?php

namespace App\Http\Requests\Api\V1\Concerns;

use Illuminate\Validation\Rule;

trait HasOrganizationValidationRules
{
    use HasSharedValidationPrimitives;

    /**
     * @return array<string, mixed>
     */
    protected function departmentRules(bool $isUpdate, ?int $ignoreId = null): array
    {
        $codeRules = $this->requiredFieldRule($isUpdate, ['string', 'max:30']);
        $codeRules[] = $this->uniqueFieldRule('departments', 'code', $ignoreId);

        return [
            'code' => $codeRules,
            'name' => $this->requiredFieldRule($isUpdate, ['string', 'max:150']),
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
        $statusRule = $isUpdate
            ? ['sometimes', 'required', 'in:active,inactive']
            : ['sometimes', 'in:active,inactive'];
        $roleRule = $isUpdate
            ? ['sometimes', 'required', 'in:admin,manager,employee']
            : ['sometimes', 'in:admin,manager,employee'];

        return [
            'employee_code' => $this->requiredFieldRule($isUpdate, ['string', 'max:50', $this->uniqueFieldRule('employees', 'employee_code', $employeeId)]),
            'full_name' => $this->requiredFieldRule($isUpdate, ['string', 'max:150']),
            'department_id' => $this->requiredFieldRule($isUpdate, ['integer', 'exists:departments,id']),
            'position_id' => $this->requiredFieldRule($isUpdate, ['integer', 'exists:positions,id']),
            'employment_type_id' => $this->requiredFieldRule($isUpdate, ['integer', 'exists:employment_types,id']),
            'join_date' => $this->requiredFieldRule($isUpdate, ['date_format:Y-m-d']),
            'status' => $statusRule,
            'email' => ['nullable', 'email', 'max:255', $this->uniqueFieldRule('user_accounts', 'email', $userAccountId)],
            'password' => $isUpdate
                ? ['nullable', 'string', 'min:8', 'max:72']
                : ['nullable', 'required_with:email', 'string', 'min:8', 'max:72'],
            'role' => $roleRule,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function employmentTypeRules(bool $isUpdate, ?int $ignoreId = null): array
    {
        return [
            'name' => $this->requiredFieldRule($isUpdate, ['string', 'max:100', $this->uniqueFieldRule('employment_types', 'name', $ignoreId)]),
            'work_days_per_week' => $this->requiredFieldRule($isUpdate, ['integer', 'in:5,6']),
            'normal_weekly_hours' => $this->requiredFieldRule($isUpdate, ['integer', 'min:1', 'max:80']),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function positionRules(bool $isUpdate, ?int $ignoreId = null): array
    {
        return [
            'title' => $this->requiredFieldRule($isUpdate, ['string', 'max:150', $this->uniqueFieldRule('positions', 'title', $ignoreId)]),
            'level' => $this->requiredFieldRule($isUpdate, ['string', 'max:50']),
            'description' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function taskRules(bool $isUpdate): array
    {
        $rules = [
            'department_id' => $this->requiredFieldRule($isUpdate, ['integer', 'exists:departments,id']),
            'title' => $this->requiredFieldRule($isUpdate, ['string', 'max:200']),
            'description' => ['nullable', 'string', 'max:2000'],
            'estimated_hours' => $this->requiredFieldRule($isUpdate, ['numeric', 'min:0.5', 'max:500']),
            'priority' => $this->requiredFieldRule($isUpdate, ['in:low,medium,high,critical']),
            'due_date' => $this->requiredFieldRule($isUpdate, ['date']),
            'status' => $isUpdate
                ? ['sometimes', 'required', 'in:open,in_progress,completed,cancelled']
                : ['sometimes', 'in:open,in_progress,completed,cancelled'],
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
        return array_merge(
            ['period_month.regex' => "Format bulan periode harus YYYY-MM (contoh: {$monthExample})."],
            $this->relationFieldMessages('department_id', 'Departemen yang dipilih', 'Departemen'),
        );
    }
}
