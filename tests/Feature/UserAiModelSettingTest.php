<?php

namespace Tests\Feature;

use App\Models\AiModel;
use App\Models\User;
use App\Models\UserAiModelSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserAiModelSettingTest extends TestCase
{
    use RefreshDatabase;

    private function model(): AiModel
    {
        return AiModel::create([
            'name' => 'Test', 'component_name' => 'GeminiAPI', 'required_params' => ['api_key', 'region'],
        ]);
    }

    public function test_only_declared_params_are_stored_and_json_is_returned(): void
    {
        $user = User::factory()->create();
        $model = $this->model();

        $this->actingAs($user)->postJson('/settings/ai-model', [
            'ai_model_id' => $model->id,
            'params' => json_encode(['api_key' => 'k', 'region' => 'eu', 'is_admin' => true]),
        ])->assertOk()->assertJsonPath('message', 'AI model settings updated.');

        $stored = UserAiModelSetting::where('user_id', $user->id)->firstOrFail();
        // The secret goes to the encrypted column, never into params.
        $this->assertSame(['region' => 'eu'], $stored->params);
        $this->assertSame('k', $stored->api_key);
    }

    public function test_non_object_or_oversized_params_are_rejected(): void
    {
        $user = User::factory()->create();
        $model = $this->model();

        $this->actingAs($user)->postJson('/settings/ai-model', [
            'ai_model_id' => $model->id, 'params' => 'not json',
        ])->assertStatus(422);

        $this->actingAs($user)->postJson('/settings/ai-model', [
            'ai_model_id' => $model->id, 'params' => ['api_key' => str_repeat('a', 501)],
        ])->assertStatus(422);
    }
}
