<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// The same file may be uploaded by different users, so uniqueness is per user, not global.
return new class extends Migration {
    private const TABLES = ['pdfs', 'ppts', 'pptxs', 'docs', 'docx'];

    public function up(): void
    {
        foreach (self::TABLES as $tableName) {
            Schema::table($tableName, function (Blueprint $table) use ($tableName) {
                $table->dropUnique("{$tableName}_hash_unique");
                $table->unique(['user_id', 'hash'], "{$tableName}_user_id_hash_unique");
            });
        }
    }

    public function down(): void
    {
        // Fails if two users now hold the same hash; those rows must be resolved manually first.
        foreach (self::TABLES as $tableName) {
            Schema::table($tableName, function (Blueprint $table) use ($tableName) {
                $table->dropUnique("{$tableName}_user_id_hash_unique");
                $table->unique('hash', "{$tableName}_hash_unique");
            });
        }
    }
};
