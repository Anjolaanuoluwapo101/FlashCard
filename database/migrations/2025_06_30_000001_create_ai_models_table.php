<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('ai_models', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('component_name');
            $table->json('required_params');
            $table->timestamps();
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('ai_models');
    }
};
