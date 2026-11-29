<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('file_chunk_questions', function (Blueprint $table) {
            $table->text('summary')->nullable()->after('stop_position');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('file_chunk_questions', function (Blueprint $table) {
            $table->dropColumn('summary');
        });
    }
};
