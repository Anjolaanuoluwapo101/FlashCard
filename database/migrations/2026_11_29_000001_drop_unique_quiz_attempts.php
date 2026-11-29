<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Remove the unique constraint that prevented retakes
        // SQLite index names vary, so we look it up dynamically
        $indexes = DB::select("PRAGMA index_list(quiz_attempts)");
        foreach ($indexes as $index) {
            $info = DB::select("PRAGMA index_info(" . $index->name . ")");
            $columns = collect($info)->map(fn($i) => $i->name)->sort()->values()->implode(',');
            if ($columns === 'quiz_id,user_id') {
                DB::statement('DROP INDEX ' . $index->name);
            }
        }
    }

    public function down(): void
    {
        Schema::table('quiz_attempts', function (Blueprint $table) {
            $table->unique(['user_id', 'quiz_id']);
        });
    }
};
