<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('question_drafts', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('quiz_id');
            $table->index('quiz_id'); //to improve query performance
            $table->json('objective_answers')->nullable()->default(json_encode([]));
            $table->json('theory_answers')->nullable()->default(json_encode([]));
            $table->timestamps();
            // $table->foreign('file_chunk_question_id')->references('id')->on('file_chunk_questions')->onDelete('cascade');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            // $table->unique(['file_chunk_question_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('question_drafts');
    }
};
