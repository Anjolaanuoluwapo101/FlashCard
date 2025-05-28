<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class AddPositionToFilesTables extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $tables = ['pdfs', 'pptxs', 'docxs', 'ppts', 'docs'];

        foreach ($tables as $table) {
            if (Schema::hasTable($table)) {
                Schema::table($table, function (Blueprint $table) {
                    if (!Schema::hasColumn($table->getTable(), 'position')) {
                        $table->integer('position')->nullable()->default(0);
                    }
                });
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $tables = ['pdfs', 'pptxs', 'docxs', 'ppts', 'docs'];

        foreach ($tables as $table) {
            if (Schema::hasTable($table)) {
                Schema::table($table, function (Blueprint $table) {
                    if (Schema::hasColumn($table->getTable(), 'position')) {
                        $table->dropColumn('position');
                    }
                });
            }
        }
    }
}
