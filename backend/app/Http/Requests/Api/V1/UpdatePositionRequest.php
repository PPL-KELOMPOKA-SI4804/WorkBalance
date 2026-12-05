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
