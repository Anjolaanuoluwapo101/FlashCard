<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up()
    {
        Schema::table('docx', function (Blueprint $table) {
            $table->string('stored_pdf_file_path')->nullable();
        });
    }
    public function down()
    {
        Schema::table('docx', function (Blueprint $table) {
            $table->dropColumn('stored_pdf_file_path');
        });
    }
};
