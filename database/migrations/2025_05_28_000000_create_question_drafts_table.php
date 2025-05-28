<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('question_drafts', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('file_chunk_question_id');
            $table->unsignedBigInteger('user_id');
            $table->json('objective_answers')->nullable();
            $table->json('theory_answers')->nullable();
            $table->timestamps();

            $table->foreign('file_chunk_question_id')->references('id')->on('file_chunk_questions')->onDelete('cascade');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->unique(['file_chunk_question_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('question_drafts');
    }
};
