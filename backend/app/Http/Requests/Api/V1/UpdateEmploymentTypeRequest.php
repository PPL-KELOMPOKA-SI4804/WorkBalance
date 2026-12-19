<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\Api\V1\Concerns\HasOrganizationValidationRules;
use App\Models\EmploymentType;
use Illuminate\Foundation\Http\FormRequest;

class UpdateEmploymentTypeRequest extends FormRequest
{
    use HasOrganizationValidationRules;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('name') && is_string($this->input('name'))) {
            $cleaned = preg_replace('/\s+/', ' ', trim($this->input('name')));
            $this->merge(['name' => $cleaned ?? trim($this->input('name'))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var EmploymentType|null $employmentType */
        $employmentType = $this->route('employmentType');

        return $this->employmentTypeRules(true, $employmentType?->id);
    }
}
