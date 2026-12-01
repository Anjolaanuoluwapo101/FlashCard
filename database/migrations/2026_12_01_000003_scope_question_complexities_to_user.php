<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Existing rows have no recorded owner, so they cannot be attributed to a user; mastery rebuilds as people study.
        DB::table('question_complexities')->delete();

        Schema::table('question_complexities', function (Blueprint $table) {
            $table->dropUnique(['question_id', 'question_type']);
            $table->foreignId('user_id')->after('id')->constrained()->cascadeOnDelete();
            $table->unique(['user_id', 'question_id', 'question_type']);
        });
    }

    public function down(): void
    {
        // Per-user rows for the same question cannot fit the old global key, so they are dropped.
        DB::table('question_complexities')->delete();

        Schema::table('question_complexities', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'question_id', 'question_type']);
            $table->dropConstrainedForeignId('user_id');
            $table->unique(['question_id', 'question_type']);
        });
    }
};
