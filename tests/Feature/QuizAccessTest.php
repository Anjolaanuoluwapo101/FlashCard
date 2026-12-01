<?php

namespace Tests\Feature;

use App\Models\FileChunkQuestion;
use App\Models\PDF;
use App\Models\Quiz;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class QuizAccessTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        $this->actingAs($this->user);
    }

    private function makeQuiz(array $overrides = []): Quiz
    {
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        $chunk = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => PDF::class,
        ]);

        return Quiz::create(array_merge([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => Str::uuid()->toString(),
            'question_format' => 'mixed',
            'title' => 'Access Quiz',
            'start_time' => now()->subMinute(),
            'end_time' => now()->addHour(),
        ], $overrides));
    }

    public function test_draft_save_requires_passcode_unlock(): void
    {
        $quiz = $this->makeQuiz(['passcode' => Hash::make('secret')]);

        $this->postJson('/draft/save', ['quiz_id' => $quiz->id])->assertStatus(403);
    }

    public function test_draft_load_requires_passcode_unlock(): void
    {
        $quiz = $this->makeQuiz(['passcode' => Hash::make('secret')]);

        $this->getJson('/draft/load?quiz_id=' . $quiz->id)->assertStatus(403);
    }

    public function test_submit_requires_passcode_unlock(): void
    {
        $quiz = $this->makeQuiz(['passcode' => Hash::make('secret')]);

        $this->postJson(route('quiz.submitQuiz', ['linkId' => $quiz->link_id]), ['force' => true])
            ->assertStatus(403);
    }

    public function test_unlocking_via_questions_endpoint_allows_draft_save(): void
    {
        $quiz = $this->makeQuiz(['passcode' => Hash::make('secret')]);

        $this->postJson(route('quiz.getQuestions', ['linkId' => $quiz->link_id]), [
            'chunk_index' => 0,
            'passcode' => 'secret',
        ])->assertStatus(200);

        $this->postJson('/draft/save', ['quiz_id' => $quiz->id])->assertStatus(200);
    }

    public function test_submit_rejected_before_quiz_start(): void
    {
        $quiz = $this->makeQuiz(['start_time' => now()->addHour(), 'end_time' => now()->addHours(2)]);

        $this->postJson(route('quiz.submitQuiz', ['linkId' => $quiz->link_id]), ['force' => true])
            ->assertStatus(403);
    }

    public function test_submit_rejected_after_quiz_end(): void
    {
        $quiz = $this->makeQuiz(['start_time' => now()->subHours(2), 'end_time' => now()->subHour()]);

        $this->postJson(route('quiz.submitQuiz', ['linkId' => $quiz->link_id]), ['force' => true])
            ->assertStatus(403);
    }

    public function test_draft_save_rejected_after_quiz_end(): void
    {
        $quiz = $this->makeQuiz(['start_time' => now()->subHours(2), 'end_time' => now()->subHour()]);

        $this->postJson('/draft/save', ['quiz_id' => $quiz->id])->assertStatus(403);
    }
}
