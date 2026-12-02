<?php

namespace Tests\Feature;

use App\Models\QuestionDraft;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuizTimerAndDraftTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        $this->actingAs($this->user);
    }

    private function quiz(array $attrs = []): Quiz
    {
        return Quiz::factory()->create(array_merge(['user_id' => $this->user->id, 'time_limit' => null], $attrs));
    }

    private function save(Quiz $quiz): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/draft/save', ['quiz_id' => $quiz->id, 'objectiveAnswers' => [1 => 'A']]);
    }

    public function test_submitting_a_timed_quiz_that_was_never_started_is_rejected(): void
    {
        $quiz = $this->quiz(['time_limit' => 10]);

        $this->postJson(route('quiz.submitQuiz', $quiz->link_id), ['force' => true])
            ->assertStatus(409)
            ->assertJsonPath('not_started', true);
    }

    public function test_autosave_cannot_start_the_clock_of_a_timed_quiz(): void
    {
        $quiz = $this->quiz(['time_limit' => 10]);

        $this->save($quiz)->assertStatus(409);

        $this->assertSame(0, QuestionDraft::count());
    }

    public function test_autosave_updates_an_existing_draft_without_touching_its_start(): void
    {
        $quiz = $this->quiz(['time_limit' => 10]);
        $draft = QuestionDraft::factory()->create(['quiz_id' => $quiz->id, 'user_id' => $this->user->id]);
        $startedAt = $draft->created_at;

        $this->save($quiz)->assertOk();

        $this->assertTrue($draft->fresh()->created_at->equalTo($startedAt));
        $this->assertSame([1 => 'A'], $draft->fresh()->objective_answers);
    }

    public function test_late_autosave_after_submit_does_not_recreate_the_draft(): void
    {
        $quiz = $this->quiz();
        QuizAttempt::factory()->create(['quiz_id' => $quiz->id, 'user_id' => $this->user->id, 'submitted_at' => now()]);

        $this->save($quiz)->assertOk()->assertJsonPath('ignored', true);

        $this->assertSame(0, QuestionDraft::count());
    }

    public function test_a_retake_quiz_can_start_a_new_draft_after_the_late_window(): void
    {
        $quiz = $this->quiz(['allow_retake' => true]);
        QuizAttempt::factory()->create(['quiz_id' => $quiz->id, 'user_id' => $this->user->id, 'submitted_at' => now()->subMinutes(5)]);

        $this->save($quiz)->assertOk();

        $this->assertSame(1, QuestionDraft::count());
    }

    public function test_a_quiz_without_attempts_still_autosaves(): void
    {
        $quiz = $this->quiz();

        $this->save($quiz)->assertOk();

        $this->assertSame(1, QuestionDraft::count());
    }
}
