<?php

namespace App\Http\Requests\Agent;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAgentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'organization_id' => ['sometimes', 'required', 'integer', 'exists:organizations,id'],
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'phone_number' => ['nullable', 'string', 'regex:/^\+[1-9]\d{1,14}$/'],
            'voice' => ['sometimes', 'string', 'max:60'],
            'languages' => ['nullable', 'array'],
            'languages.*' => ['string', 'max:20'],
            'call_transfer_enabled' => ['sometimes', 'boolean'],
            'transfer_number' => ['nullable', 'string', 'regex:/^\+[1-9]\d{1,14}$/'],
            'direction' => ['sometimes', 'in:inbound,outbound,both'],
            'call_type' => ['sometimes', 'in:sip,web'],
            'status' => ['sometimes', 'in:active,inactive'],
        ];
    }
}
