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
        Schema::table('quizzes', function (Blueprint $table) {
            $table->integer('points_per_question')->default(1)->after('time_limit');
            $table->boolean('negative_marking')->default(false)->after('points_per_question');
            $table->integer('negative_points_per_question')->default(0)->after('negative_marking');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('quizzes', function (Blueprint $table) {
            $table->dropColumn(['points_per_question', 'negative_marking', 'negative_points_per_question']);
        });
    }
};
