<?php

namespace Tests\Feature;

use App\Interfaces\AIServiceInterface;
use App\Jobs\GradeQuizJob;
use App\Models\AiModel;
use App\Models\FileChunkQuestion;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\QuizResponse;
use App\Models\StudyBuddySession;
use App\Models\TheoryQuestion;
use App\Models\User;
use App\Models\UserAiModelSetting;
use App\Services\FallbackAIService;
use App\Services\GradingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Fallback only walks groq then gemini here, so no test can reach a client that bypasses Http::fake.
 */
class TwoProviderFallback extends FallbackAIService
{
    protected array $priority = ['groq', 'gemini'];
}

class AiProviderLayerTest extends TestCase
{
    use RefreshDatabase;

    private const GROQ_URL = 'api.groq.com/*';
    private const GEMINI_URL = 'generativelanguage.googleapis.com/*';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'ai.default' => 'groq',
            'ai.providers.groq.api_key' => 'groq-env-key',
            'ai.providers.gemini.api_key' => 'gemini-env-key',
        ]);
    }

    private function groqOk(string $text = 'from groq'): array
    {
        return ['choices' => [['message' => ['content' => $text]]]];
    }

    private function geminiOk(string $text = 'from gemini'): array
    {
        return ['candidates' => [['content' => ['parts' => [['text' => $text]]]]]];
    }

    private function fallback(): FallbackAIService
    {
        return new TwoProviderFallback(retryDelayMs: 0);
    }

    // ---- Item 18: retry and failover ----

    public function test_a_rate_limited_provider_is_retried_before_giving_up(): void
    {
        Http::fake([self::GROQ_URL => Http::sequence()->push('slow down', 429)->push($this->groqOk())]);

        $this->assertSame('from groq', $this->fallback()->prompt('hi'));
        Http::assertSentCount(2);
    }

    public function test_a_failing_provider_falls_over_to_the_next_one(): void
    {
        Http::fake([
            self::GROQ_URL => Http::response('boom', 503),
            self::GEMINI_URL => Http::response($this->geminiOk()),
        ]);

        $this->assertSame('from gemini', $this->fallback()->prompt('hi'));
    }

    public function test_a_permanent_error_skips_the_retry_and_moves_on(): void
    {
        Http::fake([
            self::GROQ_URL => Http::response('bad key', 401),
            self::GEMINI_URL => Http::response($this->geminiOk()),
        ]);

        $this->assertSame('from gemini', $this->fallback()->prompt('hi'));
        Http::assertSentCount(2); // one groq call, one gemini call
    }

    public function test_when_every_provider_fails_the_error_says_so(): void
    {
        Http::fake(['*' => Http::response('down', 500)]);

        $this->expectExceptionMessage('All AI providers failed');
        $this->fallback()->prompt('hi');
    }

    public function test_no_keys_configured_reports_no_provider(): void
    {
        config(['ai.providers.groq.api_key' => null, 'ai.providers.gemini.api_key' => null]);

        $this->expectExceptionMessage('No AI provider is available');
        $this->fallback()->prompt('hi');
    }

    // ---- Item 4: per-user model and encrypted key ----

    private function geminiModel(): AiModel
    {
        return AiModel::create(['name' => 'Gemini Pro', 'component_name' => 'GeminiAPI', 'required_params' => ['api_key']]);
    }

    public function test_the_users_own_key_is_used_before_the_app_default(): void
    {
        Http::fake([self::GEMINI_URL => Http::response($this->geminiOk('mine'))]);
        $user = User::factory()->create();
        UserAiModelSetting::create([
            'user_id' => $user->id, 'ai_model_id' => $this->geminiModel()->id,
            'params' => [], 'api_key' => 'user-gemini-key', 'is_active' => true,
        ]);

        $this->actingAs($user);

        $this->assertSame('mine', $this->fallback()->prompt('hi'));
        Http::assertSent(fn ($r) => str_contains($r->url(), 'key=user-gemini-key'));
        Http::assertNotSent(fn ($r) => str_contains($r->url(), 'groq'));
    }

    public function test_a_broken_user_key_falls_back_to_the_app_default(): void
    {
        Http::fake([
            self::GEMINI_URL => Http::response('bad key', 400),
            self::GROQ_URL => Http::response($this->groqOk()),
        ]);
        $user = User::factory()->create();
        UserAiModelSetting::create([
            'user_id' => $user->id, 'ai_model_id' => $this->geminiModel()->id,
            'params' => [], 'api_key' => 'expired', 'is_active' => true,
        ]);

        $this->actingAs($user);

        $this->assertSame('from groq', $this->fallback()->prompt('hi'));
    }

    public function test_an_inactive_setting_is_ignored(): void
    {
        Http::fake([self::GROQ_URL => Http::response($this->groqOk())]);
        $user = User::factory()->create();
        UserAiModelSetting::create([
            'user_id' => $user->id, 'ai_model_id' => $this->geminiModel()->id,
            'params' => [], 'api_key' => 'unused', 'is_active' => false,
        ]);

        $this->actingAs($user);

        $this->assertSame('from groq', $this->fallback()->prompt('hi'));
        Http::assertNotSent(fn ($r) => str_contains($r->url(), 'generativelanguage'));
    }

    public function test_saved_key_is_encrypted_at_rest_and_never_returned(): void
    {
        $user = User::factory()->create();
        $model = $this->geminiModel();

        $this->actingAs($user)->postJson('/settings/ai-model', [
            'ai_model_id' => $model->id,
            'params' => json_encode(['api_key' => 'sk-super-secret']),
        ])->assertOk();

        $raw = DB::table('user_ai_model_settings')->where('user_id', $user->id)->first();
        $this->assertStringNotContainsString('sk-super-secret', $raw->api_key);
        $this->assertStringNotContainsString('sk-super-secret', (string) $raw->params);
        $this->assertSame('sk-super-secret', UserAiModelSetting::first()->api_key);
        $this->assertArrayNotHasKey('api_key', UserAiModelSetting::first()->toArray());

        $page = $this->get('/settings/profile');
        $page->assertOk();
        $this->assertStringNotContainsString('sk-super-secret', $page->getContent());
        $this->assertStringContainsString('has_key', $page->getContent());
    }

    public function test_a_blank_key_keeps_the_saved_one_and_a_new_model_becomes_active(): void
    {
        $user = User::factory()->create();
        $gemini = $this->geminiModel();
        $openai = AiModel::create(['name' => 'GPT', 'component_name' => 'OpenAIApiComponent', 'required_params' => ['api_key', 'org_id']]);

        $this->actingAs($user)->postJson('/settings/ai-model', ['ai_model_id' => $gemini->id, 'params' => ['api_key' => 'first']])->assertOk();
        $this->postJson('/settings/ai-model', ['ai_model_id' => $gemini->id, 'params' => ['api_key' => '']])->assertOk();
        $this->assertSame('first', UserAiModelSetting::first()->api_key);

        $this->postJson('/settings/ai-model', ['ai_model_id' => $openai->id, 'params' => ['api_key' => 'second', 'org_id' => 'org-1']])->assertOk();

        $active = UserAiModelSetting::where('is_active', true)->get();
        $this->assertCount(1, $active);
        $this->assertSame($openai->id, $active->first()->ai_model_id);
        $this->assertSame(['org_id' => 'org-1'], $active->first()->params);
    }

    public function test_a_model_without_a_backend_cannot_be_selected_and_a_key_is_required(): void
    {
        $user = User::factory()->create();
        $claude = AiModel::create(['name' => 'Claude 3', 'component_name' => 'ClaudeApiComponent', 'required_params' => ['api_key']]);

        $this->actingAs($user)->postJson('/settings/ai-model', ['ai_model_id' => $claude->id, 'params' => ['api_key' => 'k']])
            ->assertStatus(422);
        $this->postJson('/settings/ai-model', ['ai_model_id' => $this->geminiModel()->id, 'params' => ['api_key' => '']])
            ->assertStatus(422);
    }

    public function test_removing_settings_drops_the_key(): void
    {
        $user = User::factory()->create();
        $model = $this->geminiModel();
        $this->actingAs($user)->postJson('/settings/ai-model', ['ai_model_id' => $model->id, 'params' => ['api_key' => 'k']])->assertOk();

        $this->deleteJson("/settings/ai-model/{$model->id}")->assertOk();

        $this->assertSame(0, UserAiModelSetting::count());
    }

    // ---- Items 16 and 9: grading ----

    private function sequencedAi(array $replies, array &$optionsSeen): AIServiceInterface
    {
        return new class($replies, $optionsSeen) implements AIServiceInterface {
            public function __construct(private array $replies, private array &$seen) {}
            public function generateTheoryQuestionsFromText(string $text): array { return []; }
            public function generateObjectiveQuestionsFromText(string $text): array { return []; }
            public function prompt(string $prompt, array $options = []): string
            {
                $this->seen[] = $options;
                $reply = array_shift($this->replies);
                if ($reply instanceof \Throwable) {
                    throw $reply;
                }
                return $reply ?? 'no more replies';
            }
        };
    }

    public function test_grading_uses_zero_temperature_and_retries_unparseable_replies(): void
    {
        $seen = [];
        $ai = $this->sequencedAi(['not json', '{"is_correct": true, "explanation": "ok"}'], $seen);

        $verdict = (new GradingService($ai))->gradeTheoryAnswer('Q?', 'A', 'my answer');

        $this->assertTrue($verdict['is_correct']);
        $this->assertCount(2, $seen);
        $this->assertSame(0.0, $seen[0]['temperature']);
    }

    private function attemptWithTheory(): QuizAttempt
    {
        $attempt = QuizAttempt::factory()->create(['grading_status' => 'pending', 'total_score' => 0]);
        QuizResponse::factory()->create([
            'quiz_attempt_id' => $attempt->id,
            'question_id' => TheoryQuestion::factory()->create()->id,
            'question_type' => 'theory',
            'user_answer' => ['answer_text' => 'my answer'],
            'score' => 0,
            'is_correct' => null,
            'graded_at' => null,
        ]);

        return $attempt;
    }

    public function test_a_failed_theory_grade_marks_the_attempt_needs_review_not_completed(): void
    {
        $seen = [];
        $this->app->instance(AIServiceInterface::class, $this->sequencedAi(array_fill(0, 4, 'garbage'), $seen));
        $attempt = $this->attemptWithTheory();

        GradeQuizJob::dispatchSync($attempt);

        $this->assertSame('needs_review', $attempt->fresh()->grading_status);
        $this->assertNull(QuizResponse::first()->graded_at);
    }

    public function test_a_later_run_grades_only_the_answers_that_failed(): void
    {
        $seen = [];
        $this->app->instance(AIServiceInterface::class, $this->sequencedAi(array_fill(0, 2, 'garbage'), $seen));
        $attempt = $this->attemptWithTheory();
        GradeQuizJob::dispatchSync($attempt);

        $this->app->instance(AIServiceInterface::class, $this->sequencedAi(['{"is_correct": true, "explanation": "ok"}'], $seen));
        GradeQuizJob::dispatchSync($attempt->fresh());

        $this->assertSame('completed', $attempt->fresh()->grading_status);
        $this->assertNotNull(QuizResponse::first()->graded_at);
    }

    public function test_study_buddy_does_not_change_mastery_when_the_ai_cannot_grade(): void
    {
        $seen = [];
        $this->app->instance(AIServiceInterface::class, $this->sequencedAi(array_fill(0, 4, 'garbage'), $seen));
        $user = User::factory()->create();
        $this->actingAs($user);
        $chunk = FileChunkQuestion::factory()->create(['user_id' => $user->id]);
        $theory = TheoryQuestion::factory()->create(['file_chunk_question_id' => $chunk->id, 'answer' => 'photosynthesis']);
        $quiz = Quiz::factory()->create(['user_id' => $user->id, 'chunk_ids' => [$chunk->id], 'question_format' => 'theory']);
        $session = StudyBuddySession::factory()->create([
            'user_id' => $user->id, 'quiz_id' => $quiz->id, 'current_chunk_index' => 0, 'current_mode' => 'theory', 'progress' => [],
        ]);

        $this->postJson(route('studybuddy.checkAnswer', ['sessionId' => $session->id, 'questionId' => $theory->id]), ['answer' => 'something else'])
            ->assertOk()
            ->assertJsonPath('ai_graded', false);

        $this->assertDatabaseMissing('question_complexities', ['question_id' => $theory->id, 'question_type' => 'theory']);
    }
}
