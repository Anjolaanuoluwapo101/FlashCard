<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('file_chunk_questions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('file_id');
            $table->string('file_type'); // For polymorphic relation
            $table->unsignedBigInteger('start_position');
            $table->unsignedBigInteger('stop_position');
            $table->json('questions');
            $table->string('format'); // 'objective' or 'theory'
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('file_chunk_questions');
    }
};
