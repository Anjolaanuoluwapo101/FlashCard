<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Index names differ per driver, so find the (user_id, quiz_id) unique index by its columns.
        foreach (Schema::getIndexes('quiz_attempts') as $index) {
            $columns = collect($index['columns'])->sort()->values()->all();
            if ($index['unique'] && ! $index['primary'] && $columns === ['quiz_id', 'user_id']) {
                Schema::table('quiz_attempts', function (Blueprint $table) use ($index) {
                    $table->dropUnique($index['name']);
                });
            }
        }
    }

    public function down(): void
    {
        Schema::table('quiz_attempts', function (Blueprint $table) {
            $table->unique(['user_id', 'quiz_id']);
        });
    }
};
