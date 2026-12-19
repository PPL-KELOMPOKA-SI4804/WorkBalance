<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\Api\V1\Concerns\HasDomainValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class StoreEmployeeCompetencyRequest extends FormRequest
{
    use HasDomainValidationRules;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return $this->employeeCompetencyRules(false);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return $this->employeeCompetencyMessages(false);
    }
}
