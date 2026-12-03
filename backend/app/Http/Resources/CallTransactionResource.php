<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CallTransactionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'organization_id' => $this->organization_id,
            'agent_id' => $this->agent_id,
            'campaign_id' => $this->campaign_id,
            'organization' => $this->whenLoaded('organization', fn () => [
                'id' => $this->organization->id,
                'name' => $this->organization->name,
            ]),
            'agent' => $this->whenLoaded('agent', fn () => [
                'id' => $this->agent->id,
                'name' => $this->agent->name,
            ]),
            'direction' => $this->direction,
            'call_type' => $this->call_type,
            'from_number' => $this->from_number,
            'to_number' => $this->to_number,
            'duration_seconds' => $this->duration_seconds,
            'cost' => (string) $this->cost,
            'revenue' => (string) $this->revenue,
            'profit' => (string) $this->profit,
            'status' => $this->status,
            'called_at' => $this->called_at?->toIso8601String(),
        ];
    }
}
