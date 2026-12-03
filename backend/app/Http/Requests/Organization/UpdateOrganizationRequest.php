<?php

namespace App\Http\Requests\Organization;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateOrganizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $orgId = $this->route('organization')?->id;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'slug' => ['sometimes', 'nullable', 'string', 'max:160', Rule::unique('organizations', 'slug')->ignore($orgId)],
            'email' => ['nullable', 'email', 'max:150'],
            'status' => ['sometimes', 'in:active,inactive'],
            'concurrency_limit' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'features' => ['nullable', 'array'],
        ];
    }
}
