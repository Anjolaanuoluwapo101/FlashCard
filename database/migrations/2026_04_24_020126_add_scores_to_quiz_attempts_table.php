<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quiz_attempts', function (Blueprint $table) {
            $table->decimal('total_score', 5, 2)->nullable()->after('responses');
            $table->decimal('objective_score', 5, 2)->nullable()->after('total_score');
            $table->decimal('theory_score', 5, 2)->nullable()->after('objective_score');
            $table->string('grading_status')->default('pending')->after('theory_score');
            $table->timestamp('graded_at')->nullable()->after('grading_status');
        });
    }

    public function down(): void
    {
        Schema::table('quiz_attempts', function (Blueprint $table) {
            $table->dropColumn(['total_score', 'objective_score', 'theory_score', 'grading_status', 'graded_at']);
        });
    }
};