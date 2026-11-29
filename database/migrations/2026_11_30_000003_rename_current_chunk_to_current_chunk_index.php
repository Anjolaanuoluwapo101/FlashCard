<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('study_buddy_sessions', function (Blueprint $table) {
            $table->renameColumn('current_chunk', 'current_chunk_index');
        });
    }

    public function down(): void
    {
        Schema::table('study_buddy_sessions', function (Blueprint $table) {
            $table->renameColumn('current_chunk_index', 'current_chunk');
        });
    }
};
