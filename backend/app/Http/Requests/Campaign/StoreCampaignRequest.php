<?php

namespace App\Http\Requests\Campaign;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCampaignRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $organizationId = $this->input('organization_id');

        return [
            'organization_id' => ['required', 'integer', 'exists:organizations,id'],
            'agent_id' => [
                'required',
                'integer',
                Rule::exists('agents', 'id')->where('organization_id', $organizationId),
            ],
            'name' => ['required', 'string', 'max:150'],
            'outbound_number' => ['required', 'string', 'regex:/^\+[1-9]\d{1,14}$/'],
            'max_contacts' => ['sometimes', 'integer', 'min:1', 'max:10000'],
        ];
    }

    public function messages(): array
    {
        return [
            'outbound_number.regex' => 'Outbound number must be in valid E.164 format (e.g. +14155552671).',
            'agent_id.exists' => 'Selected agent does not belong to the chosen organization.',
        ];
    }
}
