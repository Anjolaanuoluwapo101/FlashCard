<?php

namespace Tests\Feature;

use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\QuestionComplexity;
use App\Models\QuestionDraft;
use App\Models\Quiz;
use App\Models\StudyBuddyAttempt;
use App\Models\StudyBuddySession;
use App\Models\TheoryQuestion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Objective and theory questions live in separate tables, so ids repeat.
 * Every test here uses an objective and a theory question that share an id.
 */
class MixedModeIdCollisionTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private FileChunkQuestion $chunk;
    private ObjectiveQuestion $objective;
    private TheoryQuestion $theory;
    private Quiz $quiz;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        $this->actingAs($this->user);

        $this->chunk = FileChunkQuestion::factory()->create(['user_id' => $this->user->id]);
        $this->objective = ObjectiveQuestion::factory()->create(['id' => 7, 'file_chunk_question_id' => $this->chunk->id, 'answer' => 'Option A']);
        $this->theory = TheoryQuestion::factory()->create(['id' => 7, 'file_chunk_question_id' => $this->chunk->id]);
        $this->quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$this->chunk->id],
            'question_format' => 'mixed',
        ]);
    }

    private function mixedSession(): StudyBuddySession
    {
        return StudyBuddySession::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $this->quiz->id,
            'current_chunk_index' => 0,
            'current_mode' => 'mixed',
            'progress' => [],
        ]);
    }

    public function test_answering_the_objective_does_not_hide_the_theory_with_the_same_id(): void
    {
        $session = $this->mixedSession();

        $this->postJson(route('studybuddy.checkAnswer', ['sessionId' => $session->id, 'questionId' => 7]), [
            'answer' => 'Option A',
            'type' => 'objective',
        ])->assertOk()->assertJsonPath('type', 'objective');

        $next = $this->getJson(route('studybuddy.nextQuestion', ['sessionId' => $session->id, 'step' => 1, 'filter' => 'unanswered']))
            ->assertOk();

        $next->assertJsonPath('type', 'theory');
        $this->assertSame(7, $next->json('question.id'));
    }

    public function test_tagging_complexity_targets_the_requested_type(): void
    {
        $session = $this->mixedSession();

        $this->postJson(route('studybuddy.tagComplexity', ['sessionId' => $session->id, 'questionId' => 7]), [
            'complexity' => 3,
            'type' => 'theory',
        ])->assertOk()->assertJsonPath('question_type', 'theory');

        $this->assertDatabaseHas('question_complexities', ['question_id' => 7, 'question_type' => 'theory', 'complexity' => 3]);
        $this->assertDatabaseMissing('question_complexities', ['question_id' => 7, 'question_type' => 'objective']);
    }

    public function test_weak_only_matches_by_type_and_id(): void
    {
        $session = $this->mixedSession();

        $response = $this->getJson(route('studybuddy.nextQuestion', ['sessionId' => $session->id, 'step' => 1, 'filter' => 'weak_only'])
            . '?' . http_build_query(['weak_question_ids' => ['theory:7']]))->assertOk();

        $response->assertJsonPath('type', 'theory');
        // The objective with the same id is not weak, so there is no second weak question.
        $this->getJson(route('studybuddy.nextQuestion', ['sessionId' => $session->id, 'step' => 2, 'filter' => 'weak_only'])
            . '?' . http_build_query(['weak_question_ids' => ['theory:7']]))->assertNotFound();
    }

    public function test_attempted_count_includes_both_types_with_the_same_id(): void
    {
        QuestionDraft::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $this->quiz->id,
            'objective_answers' => [7 => 'Option A'],
            'theory_answers' => [7 => 'my answer'],
        ]);

        $this->postJson(route('quiz.getQuestions', $this->quiz->link_id))
            ->assertOk()
            ->assertJsonPath('progress.total_questions', 2)
            ->assertJsonPath('progress.attempted_questions', 2);
    }

    public function test_mixed_pagination_returns_every_question_once(): void
    {
        $seen = [];
        foreach ([1, 2] as $page) {
            $response = $this->postJson(route('quiz.getQuestions', $this->quiz->link_id), ['page' => $page, 'per_page' => 1])->assertOk();
            foreach ($response->json('chunk.questions') as $q) {
                $seen[] = isset($q['options']) ? 'objective' : 'theory';
            }
        }

        sort($seen);
        $this->assertSame(['objective', 'theory'], $seen);
    }

    public function test_per_page_is_bounded(): void
    {
        $this->postJson(route('quiz.getQuestions', $this->quiz->link_id), ['per_page' => 0])
            ->assertOk()
            ->assertJsonPath('per_page', 1);

        $this->postJson(route('quiz.getQuestions', $this->quiz->link_id), ['per_page' => 100000])
            ->assertOk()
            ->assertJsonPath('per_page', 50);
    }
}
