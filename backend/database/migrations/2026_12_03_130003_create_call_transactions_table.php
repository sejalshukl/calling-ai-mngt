<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('call_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('agent_id')->constrained()->restrictOnDelete();
            $table->foreignId('campaign_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('campaign_contact_id')->nullable()->constrained()->nullOnDelete();
            $table->string('direction', 20)->default('outbound');
            $table->string('call_type', 20)->default('sip');
            $table->string('from_number', 20)->nullable();
            $table->string('to_number', 20)->nullable();
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->decimal('cost', 14, 4)->default('0.0000');
            $table->decimal('revenue', 14, 4)->default('0.0000');
            $table->decimal('profit', 14, 4)->default('0.0000');
            $table->string('status', 20)->index(); // answered, declined, failed, unanswered
            $table->timestamp('called_at')->useCurrent()->index();
            $table->timestamps();

            $table->index(['organization_id', 'called_at']);
            $table->index(['called_at', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('call_transactions');
    }
};
