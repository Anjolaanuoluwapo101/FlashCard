<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('user_ai_model_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->onDelete('cascade');
            $table->foreignId('ai_model_id')->constrained('ai_models');
            $table->json('params');
            $table->timestamps();
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('user_ai_model_settings');
    }
};
