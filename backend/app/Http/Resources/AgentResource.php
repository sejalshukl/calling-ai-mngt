<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AgentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'organization_id' => $this->organization_id,
            'organization' => $this->whenLoaded('organization', fn () => [
                'id' => $this->organization->id,
                'name' => $this->organization->name,
            ]),
            'name' => $this->name,
            'phone_number' => $this->phone_number,
            'voice' => $this->voice,
            'languages' => $this->languages ?? ['en-US'],
            'call_transfer_enabled' => $this->call_transfer_enabled,
            'transfer_number' => $this->transfer_number,
            'direction' => $this->direction,
            'call_type' => $this->call_type,
            'status' => $this->status,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
