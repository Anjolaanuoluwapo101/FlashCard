<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class CreateDocxsTable extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('docx', function (Blueprint $table) {
            $table->id();
            $table->string('unique_name')->unique();
            $table->string('original_name');
            $table->string('mime_type');
            $table->bigInteger('size');
            $table->string('hash')->unique(); // hash of file metadata for uniqueness check
            $table->string('stored_text_file_path');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('docx');
    }
}
