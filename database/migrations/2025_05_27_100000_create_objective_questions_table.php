<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('objective_questions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('file_chunk_question_id')->constrained()->onDelete('cascade');
            $table->text('question');
            $table->text('answer');
            $table->json('options');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('objective_questions');
    }
};
