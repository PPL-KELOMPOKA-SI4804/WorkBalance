<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\Api\V1\Concerns\HasWellbeingValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class StoreSafetyIncidentRequest extends FormRequest
{
    use HasWellbeingValidationRules;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return $this->safetyIncidentRules(false);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return $this->safetyIncidentMessages(false);
    }
}
