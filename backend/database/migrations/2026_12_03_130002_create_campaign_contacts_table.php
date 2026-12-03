<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('campaign_contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campaign_id')->constrained()->cascadeOnDelete();
            $table->string('phone_number', 20);
            $table->string('name')->nullable();
            $table->json('custom_fields')->nullable();
            $table->string('status', 20)->default('pending'); // pending, dialing, answered, declined, failed, unanswered
            $table->unsignedInteger('attempts')->default(0);
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->timestamp('last_attempt_at')->nullable();
            $table->string('error_message')->nullable();
            $table->timestamps();

            $table->unique(['campaign_id', 'phone_number']);
            $table->index(['campaign_id', 'status']);
            $table->index(['phone_number', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('campaign_contacts');
    }
};
