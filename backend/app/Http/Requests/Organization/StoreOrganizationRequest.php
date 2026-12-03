<?php

namespace App\Http\Requests\Organization;

use Illuminate\Foundation\Http\FormRequest;

class StoreOrganizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'slug' => ['nullable', 'string', 'max:160', 'unique:organizations,slug'],
            'email' => ['nullable', 'email', 'max:150'],
            'status' => ['sometimes', 'in:active,inactive'],
            'concurrency_limit' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'features' => ['nullable', 'array'],
        ];
    }
}
