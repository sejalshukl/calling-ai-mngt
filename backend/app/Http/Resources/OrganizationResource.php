<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrganizationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'email' => $this->email,
            'status' => $this->status,
            'concurrency_limit' => $this->concurrency_limit,
            'features' => $this->features ?? [],
            'agents_count' => $this->whenCounted('agents'),
            'wallet' => $this->whenLoaded('wallet', fn () => $this->wallet ? [
                'id' => $this->wallet->id,
                'balance' => (string) $this->wallet->balance,
                'currency' => $this->wallet->currency,
            ] : null),
            'agents' => AgentResource::collection($this->whenLoaded('agents')),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
