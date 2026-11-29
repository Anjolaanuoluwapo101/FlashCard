<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('module_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('module_id')->constrained()->onDelete('cascade');
            $table->string('file_type'); // pdf, pptx, docx
            $table->unsignedBigInteger('file_id');
            $table->timestamps();

            $table->unique(['module_id', 'file_type', 'file_id']);
            $table->index('module_id');
            $table->index(['file_type', 'file_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('module_files');
    }
};
