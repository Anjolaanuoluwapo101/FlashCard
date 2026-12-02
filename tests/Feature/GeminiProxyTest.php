<?php

namespace Tests\Feature;

use App\Models\AiModel;
use App\Models\User;
use App\Models\UserAiModelSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GeminiProxyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['ai.providers.gemini.api_key' => 'app-key']);
    }

    private function fakeGemini(): void
    {
        Http::fake([
            '*:generateContent*' => Http::response(['candidates' => [['content' => ['parts' => [['text' => 'hello']]]]]]),
            '*cachedContents*' => Http::response(['name' => 'cachedContents/abc']),
        ]);
    }

    public function test_generate_returns_text_using_the_app_key(): void
    {
        $this->fakeGemini();

        $this->actingAs(User::factory()->create())
            ->postJson('/ai/gemini/generate', ['prompt' => 'Explain'])
            ->assertOk()->assertJson(['text' => 'hello']);

        Http::assertSent(fn ($r) => str_contains($r->url(), 'key=app-key'));
    }

    public function test_users_own_saved_key_is_preferred_and_never_returned(): void
    {
        $this->fakeGemini();
        $user = User::factory()->create();
        $model = AiModel::create(['name' => 'Gemini', 'component_name' => 'GeminiAPI', 'required_params' => ['api_key']]);
        UserAiModelSetting::create(['user_id' => $user->id, 'ai_model_id' => $model->id, 'params' => [], 'api_key' => 'user-key', 'is_active' => true]);

        $response = $this->actingAs($user)->postJson('/ai/gemini/generate', ['prompt' => 'Explain'])->assertOk();

        $this->assertStringNotContainsString('user-key', $response->getContent());
        Http::assertSent(fn ($r) => str_contains($r->url(), 'key=user-key'));
    }

    public function test_images_are_sent_inline(): void
    {
        $this->fakeGemini();

        $this->actingAs(User::factory()->create())->post('/ai/gemini/generate', [
            'prompt' => 'Describe',
            'images' => [UploadedFile::fake()->image('a.png')],
        ], ['Accept' => 'application/json'])->assertOk();

        Http::assertSent(fn ($r) => isset($r['contents'][0]['parts'][1]['inlineData']['data']));
    }

    public function test_cache_can_be_created_then_used_only_by_the_session_that_made_it(): void
    {
        $this->fakeGemini();
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/ai/gemini/cache', ['prompt' => 'Transcript'])
            ->assertOk()->assertJson(['cache_id' => 'cachedContents/abc']);

        $this->postJson('/ai/gemini/generate', ['prompt' => 'Q', 'cache_id' => 'cachedContents/abc'])->assertOk();
        Http::assertSent(fn ($r) => ($r['cachedContent'] ?? null) === 'cachedContents/abc');

        // A different session cannot borrow someone else's cache.
        $this->flushSession();
        $this->actingAs(User::factory()->create())
            ->postJson('/ai/gemini/generate', ['prompt' => 'Q', 'cache_id' => 'cachedContents/abc'])
            ->assertStatus(422);
    }

    public function test_provider_failure_is_a_generic_502_without_upstream_detail(): void
    {
        Http::fake(['*' => Http::response(['error' => 'quota secret detail'], 429)]);

        $response = $this->actingAs(User::factory()->create())
            ->postJson('/ai/gemini/generate', ['prompt' => 'Explain'])->assertStatus(502);

        $this->assertStringNotContainsString('quota secret detail', $response->getContent());
    }

    public function test_no_key_anywhere_is_a_422(): void
    {
        config(['ai.providers.gemini.api_key' => null]);

        $this->actingAs(User::factory()->create())
            ->postJson('/ai/gemini/generate', ['prompt' => 'Explain'])->assertStatus(422);
    }

    public function test_requires_login_and_a_prompt(): void
    {
        $this->postJson('/ai/gemini/generate', ['prompt' => 'x'])->assertUnauthorized();
        $this->actingAs(User::factory()->create())->postJson('/ai/gemini/generate', [])->assertStatus(422);
    }
}
