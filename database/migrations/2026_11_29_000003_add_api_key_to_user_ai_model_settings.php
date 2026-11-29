<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_ai_model_settings', function (Blueprint $table) {
            $table->text('api_key')->nullable()->after('params'); // encrypted API key
        });
    }

    public function down(): void
    {
        Schema::table('user_ai_model_settings', function (Blueprint $table) {
            $table->dropColumn('api_key');
        });
    }
};
