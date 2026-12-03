<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CampaignContactResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'campaign_id' => $this->campaign_id,
            'phone_number' => $this->phone_number,
            'name' => $this->name,
            'custom_fields' => $this->custom_fields,
            'status' => $this->status,
            'attempts' => $this->attempts,
            'duration_seconds' => $this->duration_seconds,
            'last_attempt_at' => $this->last_attempt_at?->toIso8601String(),
            'error_message' => $this->error_message,
        ];
    }
}
