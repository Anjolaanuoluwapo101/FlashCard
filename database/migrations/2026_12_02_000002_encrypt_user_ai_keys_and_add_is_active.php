<?php

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_ai_model_settings', function (Blueprint $table) {
            $table->boolean('is_active')->default(false)->after('api_key');
        });

        // Keys used to sit in plain JSON inside params. Move them to the encrypted column.
        DB::table('user_ai_model_settings')->orderBy('id')->each(function ($row) {
            $params = json_decode($row->params ?? '[]', true);
            $params = is_array($params) ? $params : [];
            $plain = $params['api_key'] ?? null;
            unset($params['api_key']);

            $column = $row->api_key;
            if ($column) {
                try {
                    Crypt::decryptString($column);
                    $column = null; // already encrypted, keep as is
                } catch (DecryptException) {
                    $plain = $plain ?: $column; // a plaintext value in the column
                }
            }

            DB::table('user_ai_model_settings')->where('id', $row->id)->update([
                'params' => json_encode($params),
                'api_key' => $plain ? Crypt::encryptString($plain) : $row->api_key,
            ]);
        });
    }

    public function down(): void
    {
        // Keys stay encrypted on rollback; only the flag goes away.
        Schema::table('user_ai_model_settings', function (Blueprint $table) {
            $table->dropColumn('is_active');
        });
    }
};
