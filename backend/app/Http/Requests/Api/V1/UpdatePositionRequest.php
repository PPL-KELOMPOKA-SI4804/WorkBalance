<?php

namespace App\Http\Requests\Api\V1;

use App\Models\Position;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePositionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        foreach (['title', 'level'] as $field) {
            if ($this->has($field) && is_string($this->input($field))) {
                $cleaned = preg_replace('/\s+/', ' ', trim($this->input($field)));
                $normalized[$field] = $cleaned ?? trim($this->input($field));
            }
        }

        if ($this->has('description') && is_string($this->input('description'))) {
            $trimmed = trim($this->input('description'));
            $normalized['description'] = $trimmed === '' ? null : $trimmed;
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
        /** @var Position|null $position */
        $position = $this->route('position');
        $positionId = $position?->id;

        return [
            'title' => [
                'sometimes',
                'required',
                'string',
                'max:150',
                Rule::unique('positions', 'title')->ignore($positionId),
            ],
            'level' => ['sometimes', 'required', 'string', 'max:50'],
            'description' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
