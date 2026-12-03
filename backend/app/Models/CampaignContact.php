<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CampaignContact extends Model
{
    protected $fillable = [
        'campaign_id',
        'phone_number',
        'name',
        'custom_fields',
        'status',
        'attempts',
        'duration_seconds',
        'last_attempt_at',
        'error_message',
    ];

    protected function casts(): array
    {
        return [
            'custom_fields' => 'array',
            'attempts' => 'integer',
            'duration_seconds' => 'integer',
            'last_attempt_at' => 'datetime',
        ];
    }

    public function campaign(): BelongsTo
    {
        return $this->belongsTo(Campaign::class);
    }
}
