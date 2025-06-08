<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('objective_questions', function (Blueprint $table) {
            // $table->dropForeign(['quiz_id']); // In case it exists
            $table->foreign('quiz_id')
                ->references('id')->on('quizzes')
                ->onDelete('set null');
        });
        Schema::table('theory_questions', function (Blueprint $table) {
            // $table->dropForeign(['quiz_id']); // In case it exists
            $table->foreign('quiz_id')
                ->references('id')->on('quizzes')
                ->onDelete('set null');
        });
    }
    public function down(): void {
        Schema::table('objective_questions', function (Blueprint $table) {
            $table->dropForeign(['quiz_id']);
        });
        Schema::table('theory_questions', function (Blueprint $table) {
            $table->dropForeign(['quiz_id']);
        });
    }
};
