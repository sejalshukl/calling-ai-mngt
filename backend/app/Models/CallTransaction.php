<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CallTransaction extends Model
{
    protected $fillable = [
        'organization_id',
        'agent_id',
        'campaign_id',
        'campaign_contact_id',
        'direction',
        'call_type',
        'from_number',
        'to_number',
        'duration_seconds',
        'cost',
        'revenue',
        'profit',
        'status',
        'called_at',
    ];

    protected function casts(): array
    {
        return [
            'duration_seconds' => 'integer',
            'cost' => 'decimal:4',
            'revenue' => 'decimal:4',
            'profit' => 'decimal:4',
            'called_at' => 'datetime',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function agent(): BelongsTo
    {
        return $this->belongsTo(Agent::class);
    }

    public function campaign(): BelongsTo
    {
        return $this->belongsTo(Campaign::class);
    }
}
