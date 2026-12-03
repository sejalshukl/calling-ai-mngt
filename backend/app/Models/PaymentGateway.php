<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PaymentGateway extends Model
{
    protected $fillable = [
        'provider',
        'is_active',
        'mode',
        'publishable_key',
        'secret_key',
        'webhook_secret',
    ];

    protected $hidden = [
        'secret_key',
        'webhook_secret',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'secret_key' => 'encrypted',
            'webhook_secret' => 'encrypted',
        ];
    }
}
