<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaymentGatewayResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'provider' => $this->provider,
            'is_active' => $this->is_active,
            'mode' => $this->mode,
            'publishable_key' => $this->publishable_key,
            'has_secret_key' => ! empty($this->secret_key),
            'has_webhook_secret' => ! empty($this->webhook_secret),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
