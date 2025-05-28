<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('file_chunk_questions', function (Blueprint $table) {
            $table->string('file_hash')->after('file_type');
        });
    }

    public function down(): void
    {
        Schema::table('file_chunk_questions', function (Blueprint $table) {
            $table->dropColumn('file_hash');
        });
    }
};
