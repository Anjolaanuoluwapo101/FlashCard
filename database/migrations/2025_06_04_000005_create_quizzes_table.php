<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class CreateQuizzesTable extends Migration
{
    public function up()
    {
        Schema::create('quizzes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->onDelete('cascade');
            $table->json('chunk_ids')->default(json_encode([]));
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('passcode')->nullable();
            $table->string('link_id')->unique();
            $table->integer('time_limit')->nullable()->comment('Time limit in minutes');
            $table->timestamp('start_time')->nullable();
            $table->timestamp('end_time')->nullable();
            $table->json('generation_progress')->nullable();
            $table->json('chunk_progress')->nullable();
            $table->timestamps();
        });
    }

    public function down()
    {
        Schema::dropIfExists('quizzes');
    }
}
