<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Campaign extends Model
{
    public const ACTIVE_STATUSES = ['queued', 'running', 'paused'];

    protected $fillable = [
        'organization_id',
        'agent_id',
        'name',
        'outbound_number',
        'status',
        'max_contacts',
        'total_contacts',
        'processed_contacts',
        'successful_calls',
        'failed_calls',
        'started_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'max_contacts' => 'integer',
            'total_contacts' => 'integer',
            'processed_contacts' => 'integer',
            'successful_calls' => 'integer',
            'failed_calls' => 'integer',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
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

    public function contacts(): HasMany
    {
        return $this->hasMany(CampaignContact::class);
    }

    public function callTransactions(): HasMany
    {
        return $this->hasMany(CallTransaction::class);
    }
}
