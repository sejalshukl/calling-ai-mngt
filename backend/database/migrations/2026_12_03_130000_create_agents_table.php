<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('agents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('phone_number', 20)->nullable();
            $table->string('voice', 60)->default('alloy');
            $table->json('languages')->nullable();
            $table->boolean('call_transfer_enabled')->default(false);
            $table->string('transfer_number', 20)->nullable();
            $table->string('direction', 20)->default('outbound'); // inbound, outbound, both
            $table->string('call_type', 20)->default('sip'); // sip, web
            $table->string('status', 20)->default('active')->index();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['organization_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('agents');
    }
};
