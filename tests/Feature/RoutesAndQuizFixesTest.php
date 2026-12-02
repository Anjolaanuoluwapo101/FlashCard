<?php

namespace Tests\Feature;

use App\Models\FileChunkQuestion;
use App\Models\PDF;
use App\Models\Quiz;
use App\Models\StudyBuddySession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class RoutesAndQuizFixesTest extends TestCase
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
            'question_format' => 'objective',
            'title' => 'Quiz',
        ], $overrides));
    }

    public function test_pages_without_a_frontend_are_gone(): void
    {
        $this->get('/quiz/create')->assertStatus(405); // only POST exists
        $this->get('/file/questions')->assertNotFound();
    }

    public function test_generation_progress_returns_404_for_unknown_link(): void
    {
        $this->getJson(route('quiz.generationProgress', ['linkId' => 'nope']))->assertNotFound();
    }

    public function test_generate_questions_is_post_only(): void
    {
        $quiz = $this->makeQuiz();

        $this->get('/quiz/generate/questions/' . $quiz->link_id)->assertStatus(405);
    }

    public function test_generate_questions_returns_immediately_and_records_progress(): void
    {
        $quiz = $this->makeQuiz();

        $this->postJson(route('quiz.generateAllQuestionsForQuiz', ['linkId' => $quiz->link_id]))
            ->assertStatus(202)
            ->assertJsonPath('total', 1);

        // The sync queue runs the job after the response, so progress is final by now.
        $progress = $this->getJson(route('quiz.generationProgress', ['linkId' => $quiz->link_id]))
            ->assertOk()->json('progress');
        $this->assertSame(1, $progress['processed']);
        $this->assertSame(1, $progress['total']);
    }

    public function test_generate_questions_is_owner_only(): void
    {
        $quiz = $this->makeQuiz(['user_id' => User::factory()->create()->id]);

        $this->postJson(route('quiz.generateAllQuestionsForQuiz', ['linkId' => $quiz->link_id]))->assertForbidden();
    }

    public function test_failed_generation_job_marks_every_section_as_failed(): void
    {
        $quiz = $this->makeQuiz();

        (new \App\Jobs\GenerateQuizQuestionsJob($quiz))->failed(new \RuntimeException('boom'));

        $progress = json_decode($quiz->fresh()->generation_progress, true);
        $this->assertSame(1, $progress['processed']);
        $this->assertSame(1, $progress['failed']);
    }

    public function test_attempt_page_is_not_served_while_generation_is_unfinished(): void
    {
        $quiz = $this->makeQuiz(['generation_progress' => json_encode(['processed' => 1, 'total' => 3])]);

        $this->get(route('quiz.index', ['linkId' => $quiz->link_id]))->assertStatus(409);
    }

    public function test_study_session_can_store_current_chunk_index(): void
    {
        $quiz = $this->makeQuiz();

        $session = StudyBuddySession::create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'current_chunk_index' => 2,
            'current_mode' => 'objective',
        ]);

        $this->assertSame(2, $session->fresh()->current_chunk_index);
    }

    public function test_draft_load_requires_quiz_id(): void
    {
        $this->getJson('/draft/load')->assertStatus(422);
    }
}
