<?php

namespace Tests\Feature;

use App\Models\AiModel;
use App\Models\User;
use App\Models\UserAiModelSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class EncryptUserAiKeysMigrationTest extends TestCase
{
    use RefreshDatabase;

    private function runMigration(): void
    {
        $migration = require database_path('migrations/2026_12_02_000002_encrypt_user_ai_keys_and_add_is_active.php');
        $migration->down();
        $migration->up();
    }

    private function legacyRow(array $overrides): int
    {
        $model = AiModel::create(['name' => 'Gemini', 'component_name' => 'GeminiAPI', 'required_params' => ['api_key']]);

        return DB::table('user_ai_model_settings')->insertGetId($overrides + [
            'user_id' => User::factory()->create()->id,
            'ai_model_id' => $model->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_plaintext_keys_in_params_move_to_the_encrypted_column(): void
    {
        $id = $this->legacyRow(['params' => json_encode(['api_key' => 'plain-secret', 'region' => 'eu']), 'api_key' => null]);

        $this->runMigration();

        $raw = DB::table('user_ai_model_settings')->find($id);
        $this->assertStringNotContainsString('plain-secret', $raw->api_key);
        $this->assertSame(['region' => 'eu'], json_decode($raw->params, true));
        $this->assertSame('plain-secret', UserAiModelSetting::find($id)->api_key);
        $this->assertFalse((bool) $raw->is_active);
    }

    public function test_an_already_encrypted_key_is_left_alone(): void
    {
        $encrypted = Crypt::encryptString('kept');
        $id = $this->legacyRow(['params' => json_encode([]), 'api_key' => $encrypted]);

        $this->runMigration();

        $this->assertSame('kept', UserAiModelSetting::find($id)->api_key);
    }
}
