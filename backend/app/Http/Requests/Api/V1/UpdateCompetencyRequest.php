<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\Api\V1\Concerns\HasDomainValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCompetencyRequest extends FormRequest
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
        return $this->competencyRules(true, $this->route('competency')?->id);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return $this->competencyMessages(true);
    }
}
