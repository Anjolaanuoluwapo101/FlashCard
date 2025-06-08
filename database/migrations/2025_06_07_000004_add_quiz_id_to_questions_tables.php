<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('objective_questions', function (Blueprint $table) {
            $table->unsignedBigInteger('quiz_id')->nullable()->after('file_chunk_question_id');
            $table->index('quiz_id');
        });
        Schema::table('theory_questions', function (Blueprint $table) {
            $table->unsignedBigInteger('quiz_id')->nullable()->after('file_chunk_question_id');
            $table->index('quiz_id');
        });
    }
    public function down(): void {
        Schema::table('objective_questions', function (Blueprint $table) {
            $table->dropColumn('quiz_id');
        });
        Schema::table('theory_questions', function (Blueprint $table) {
            $table->dropColumn('quiz_id');
        });
    }
};
