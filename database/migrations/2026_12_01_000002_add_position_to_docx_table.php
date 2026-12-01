<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// The original position migration targeted a non-existent `docxs` table, so `docx` never got the column.
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('docx') && !Schema::hasColumn('docx', 'position')) {
            Schema::table('docx', function (Blueprint $table) {
                $table->integer('position')->nullable()->default(0);
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('docx', 'position')) {
            Schema::table('docx', function (Blueprint $table) {
                $table->dropColumn('position');
            });
        }
    }
};
