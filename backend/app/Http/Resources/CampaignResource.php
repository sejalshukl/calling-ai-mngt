<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CampaignResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $total = (int) $this->total_contacts;
        $processed = (int) $this->processed_contacts;
        $progress = $total > 0 ? round(($processed / $total) * 100, 1) : 0.0;

        return [
            'id' => $this->id,
            'organization_id' => $this->organization_id,
            'agent_id' => $this->agent_id,
            'organization' => $this->whenLoaded('organization', fn () => [
                'id' => $this->organization->id,
                'name' => $this->organization->name,
                'concurrency_limit' => $this->organization->concurrency_limit,
            ]),
            'agent' => $this->whenLoaded('agent', fn () => [
                'id' => $this->agent->id,
                'name' => $this->agent->name,
                'call_type' => $this->agent->call_type,
            ]),
            'name' => $this->name,
            'outbound_number' => $this->outbound_number,
            'status' => $this->status,
            'max_contacts' => $this->max_contacts,
            'total_contacts' => $total,
            'processed_contacts' => $processed,
            'successful_calls' => (int) $this->successful_calls,
            'failed_calls' => (int) $this->failed_calls,
            'progress_percentage' => $progress,
            'started_at' => $this->started_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
