<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quiz_responses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quiz_attempt_id')->constrained()->onDelete('cascade');
            $table->unsignedBigInteger('question_id');
            $table->enum('question_type', ['objective', 'theory']);
            $table->json('user_answer');
            $table->decimal('score', 5, 2)->nullable();
            $table->boolean('is_correct')->nullable();
            $table->timestamp('graded_at')->nullable();
            $table->text('grading_notes')->nullable();
            $table->timestamps();

            $table->index(['quiz_attempt_id', 'question_type']);
            $table->index(['quiz_attempt_id', 'question_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quiz_responses');
    }
};