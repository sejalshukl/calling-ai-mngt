<?php

namespace App\Http\Requests\Agent;

use Illuminate\Foundation\Http\FormRequest;

class StoreAgentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'organization_id' => ['required', 'integer', 'exists:organizations,id'],
            'name' => ['required', 'string', 'max:150'],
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
