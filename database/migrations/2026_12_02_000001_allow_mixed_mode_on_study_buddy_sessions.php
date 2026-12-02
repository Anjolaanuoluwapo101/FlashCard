<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // The toggle cycles objective -> theory -> mixed, but the enum never allowed 'mixed'.
    public function up(): void
    {
        Schema::table('study_buddy_sessions', function (Blueprint $table) {
            $table->string('current_mode')->default('objective')->change();
        });
    }

    public function down(): void
    {
        // Left as string: narrowing back to an enum would reject any saved 'mixed' rows.
    }
};
