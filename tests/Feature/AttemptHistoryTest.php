<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Module;
use App\Models\ModuleFile;
use App\Models\PDF;
use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\QuestionComplexity;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\QuizResponse;
use Illuminate\Foundation\Testing\RefreshDatabase;

class AttemptHistoryTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create(['email_verified_at' => now()]);
        $this->actingAs($this->user);
    }

    /** @test */
    public function dashboard_shows_module_progress_with_mastery_stats()
    {
        $module = Module::factory()->create(['user_id' => $this->user->id]);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::factory()->create([
            'module_id' => $module->id,
            'file_type' => 'pdf',
            'file_id' => $pdf->id,
        ]);

        $chunk = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => 'App\Models\PDF',
        ]);

        $q1 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
        ]);
        $q2 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
        ]);
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $q1->id,
            'question_type' => 'objective',
            'complexity' => 3,
        ]);
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $q2->id,
            'question_type' => 'objective',
            'complexity' => 3,
        ]);

        $response = $this->getJson('/dashboard/data');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'modules' => [
                    '*' => [
                        'id', 'name', 'file_count', 'progress_percent',
                    ],
                ],
            ]);
    }

    /** @test */
    public function dashboard_shows_in_progress_draft()
    {
        $quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'title' => 'My In-Progress Quiz',
        ]);

        \App\Models\QuestionDraft::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
        ]);

        $response = $this->getJson('/dashboard/data');

        $response->assertStatus(200)
            ->assertJson([
                'in_progress_draft' => [
                    'quiz_id' => $quiz->id,
                    'title' => 'My In-Progress Quiz',
                    'link_id' => $quiz->link_id,
                ],
            ]);
    }

    /** @test */
    public function attempt_show_returns_detailed_responses_with_questions()
    {
        $module = Module::factory()->create(['user_id' => $this->user->id]);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::factory()->create([
            'module_id' => $module->id,
            'file_type' => 'pdf',
            'file_id' => $pdf->id,
        ]);

        $chunk = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => 'App\Models\PDF',
        ]);

        $question = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'correct_answer',
        ]);

        $quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-attempt-show',
            'question_format' => 'objective',
            'title' => 'Test Quiz',
        ]);

        $attempt = QuizAttempt::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'status' => 'submitted',
            'submitted_at' => now(),
            'total_score' => 85.00,
            'objective_score' => 50.00,
            'theory_score' => 35.00,
            'grading_status' => 'completed',
            'graded_at' => now(),
        ]);

        QuizResponse::factory()->create([
            'quiz_attempt_id' => $attempt->id,
            'question_id' => $question->id,
            'question_type' => 'objective',
            'user_answer' => ['option_text' => 'correct_answer'],
            'score' => 50.00,
            'is_correct' => true,
            'graded_at' => now(),
        ]);

        $response = $this->getJson("/quiz/attempts/{$attempt->id}");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'attempt' => [
                    'id', 'quiz_id', 'total_score', 'objective_score',
                    'theory_score', 'grading_status', 'submitted_at',
                    'quiz' => ['title'],
                ],
                'responses' => [
                    '*' => [
                        'id', 'question_type', 'score', 'is_correct',
                        'grading_notes', 'question_text', 'options',
                        'user_answer', 'correct_answer',
                    ],
                ],
            ]);
    }

    /** @test */
    public function attempt_show_returns_404_for_nonexistent_attempt()
    {
        $response = $this->getJson('/quiz/attempts/99999');
        $response->assertStatus(404);
    }

    /** @test */
    public function user_cannot_see_another_users_attempts()
    {
        $otherUser = User::factory()->create();
        $otherQuiz = Quiz::factory()->create(['user_id' => $otherUser->id]);
        $otherAttempt = QuizAttempt::factory()->create([
            'user_id' => $otherUser->id,
            'quiz_id' => $otherQuiz->id,
        ]);

        $response = $this->getJson("/quiz/attempts/{$otherAttempt->id}");
        $response->assertStatus(404);
    }

    /** @test */
    public function attempt_index_returns_module_progress()
    {
        $module = Module::factory()->create(['user_id' => $this->user->id]);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::factory()->create([
            'module_id' => $module->id,
            'file_type' => 'pdf',
            'file_id' => $pdf->id,
        ]);

        $response = $this->getJson(route('attempts.index'));

        $response->assertStatus(200)
            ->assertJsonStructure([
                'moduleProgress' => [
                    '*' => [
                        'module_id', 'module_name', 'file_count',
                        'total_questions', 'mastered_questions',
                        'struggling_questions', 'mastery_percent',
                    ],
                ],
            ]);
        $this->assertCount(1, $response->json('moduleProgress'));
    }

    /** @test */
    public function attempt_index_module_progress_shows_correct_mastery()
    {
        $module = Module::factory()->create(['user_id' => $this->user->id]);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::factory()->create([
            'module_id' => $module->id,
            'file_type' => 'pdf',
            'file_id' => $pdf->id,
        ]);

        $chunk = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => 'App\Models\PDF',
        ]);

        $q1 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
        ]);
        $q2 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
        ]);
        $q3 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
        ]);
        $q4 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
        ]);

        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $q1->id,
            'question_type' => 'objective',
            'complexity' => 3,
        ]);
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $q2->id,
            'question_type' => 'objective',
            'complexity' => 3,
        ]);
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $q3->id,
            'question_type' => 'objective',
            'complexity' => 1,
        ]);
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $q4->id,
            'question_type' => 'objective',
            'complexity' => 1,
        ]);

        $response = $this->getJson(route('attempts.index'));

        $response->assertStatus(200)
            ->assertJsonCount(1, 'moduleProgress')
            ->assertJsonFragment([
                'module_name' => $module->name,
                'total_questions' => 4,
                'mastered_questions' => 2,
                'struggling_questions' => 2,
                'mastery_percent' => 50.0,
            ]);
    }
}
