<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('question_complexities', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('question_id');
            $table->string('question_type'); // 'objective' or 'theory'
            $table->enum('complexity', ['easy', 'medium', 'hard'])->default('easy');
            //column that stores the time limit and hint for the question
            $table->integer('time_limit')->nullable(); // Optional time limit for the question in seconds
            $table->string('hint')->nullable(); // Optional hint for the question
            $table->timestamps();
            $table->index(['question_id', 'question_type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('question_complexities');
    }
};
