<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Module;
use App\Models\ModuleFile;
use App\Models\PDF;
use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;
use App\Models\QuestionComplexity;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\QuestionDraft;
use App\Models\StudyBuddySession;
use App\Models\StudyBuddyAttempt;
use Illuminate\Foundation\Testing\RefreshDatabase;

class StudyBuddySyncTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        $this->actingAs($this->user);
    }

    /** @test */
    public function quiz_submission_returns_weak_question_ids()
    {
        // Create module, PDF, chunks, questions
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

        // Create 3 objective questions: 1 wrong, 2 correct
        $wrongQ = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'correct_answer',
        ]);
        $correctQ1 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'answer1',
        ]);
        $correctQ2 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'answer2',
        ]);

        $quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-123',
            'question_format' => 'objective',
            'title' => 'Test Quiz',
        ]);

        // Create draft with answers: 1 wrong, 2 correct
        $draft = QuestionDraft::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'objective_answers' => [
                $wrongQ->id => 'wrong_answer',
                $correctQ1->id => 'answer1',
                $correctQ2->id => 'answer2',
            ],
            'theory_answers' => [],
        ]);

        $response = $this->postJson(route('quiz.submitQuiz', ['linkId' => $quiz->link_id]), [
            'force' => true,
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure([
                'quiz_id', 'attempted_questions', 'total_questions',
                'submitted_at', 'locked', 'weak_question_ids', 'attempt',
            ]);

        // Wrong question should be in weak_question_ids
        $this->assertContains($wrongQ->id, $response->json('weak_question_ids'));
        // Correct questions should NOT be in weak_question_ids
        $this->assertNotContains($correctQ1->id, $response->json('weak_question_ids'));
        $this->assertNotContains($correctQ2->id, $response->json('weak_question_ids'));
    }

    /** @test */
    public function study_buddy_next_question_weak_only_returns_wrong_questions_first()
    {
        // Create module, PDF, chunks, questions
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

        // Create 3 objective questions
        $q1 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'answer1',
        ]);
        $q2 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'answer2',
        ]);
        $q3 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'answer3',
        ]);

        $quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-456',
            'question_format' => 'objective',
            'title' => 'Test Quiz',
        ]);

        // Create a StudyBuddySession
        $session = StudyBuddySession::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'current_chunk_index' => 0,
            'current_mode' => 'objective',
            'progress' => [],
        ]);

        // Request weak_only with q1 as wrong
        $url = route('studybuddy.nextQuestion', [
            'sessionId' => $session->id,
            'step' => 1,
            'filter' => 'weak_only',
        ]) . '?' . http_build_query(['weak_question_ids' => [$q1->id]]);
        $response = $this->getJson($url)->json();

        // First question should be the weak one (q1)
        $firstQuestion = $response['question'] ?? null;
        $this->assertNotNull($firstQuestion);
        $this->assertEquals($q1->id, $firstQuestion['id']);
    }

    /** @test */
    public function submit_answer_updates_question_complexity_correct_increases()
    {
        // Create module, PDF, chunks, questions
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

        // Set initial complexity to 2
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $question->id,
            'question_type' => 'objective',
            'complexity' => 2,
        ]);

        $quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-789',
            'question_format' => 'objective',
            'title' => 'Test Quiz',
        ]);

        $session = StudyBuddySession::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'current_chunk_index' => 0,
            'current_mode' => 'objective',
            'progress' => [],
        ]);

        // Submit correct answer
        $response = $this->postJson(route('studybuddy.checkAnswer', [
            'sessionId' => $session->id,
            'questionId' => $question->id,
        ]), [
            'answer' => 'correct_answer',
        ]);

        $response->assertStatus(200)
            ->assertJson(['is_correct' => true, 'result' => 'correct']);

        // Complexity should increase from 2 to 3
        $complexity = QuestionComplexity::where('question_id', $question->id)
            ->where('question_type', 'objective')
            ->first();
        $this->assertEquals(3, $complexity->complexity);
    }

    /** @test */
    public function submit_answer_updates_question_complexity_wrong_decreases()
    {
        // Create module, PDF, chunks, questions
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

        // Set initial complexity to 2
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $question->id,
            'question_type' => 'objective',
            'complexity' => 2,
        ]);

        $quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-101',
            'question_format' => 'objective',
            'title' => 'Test Quiz',
        ]);

        $session = StudyBuddySession::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'current_chunk_index' => 0,
            'current_mode' => 'objective',
            'progress' => [],
        ]);

        // Submit wrong answer
        $response = $this->postJson(route('studybuddy.checkAnswer', [
            'sessionId' => $session->id,
            'questionId' => $question->id,
        ]), [
            'answer' => 'wrong_answer',
        ]);

        $response->assertStatus(200)
            ->assertJson(['is_correct' => false, 'result' => 'incorrect']);

        // Complexity should decrease from 2 to 1
        $complexity = QuestionComplexity::where('question_id', $question->id)
            ->where('question_type', 'objective')
            ->first();
        $this->assertEquals(1, $complexity->complexity);
    }

    /** @test */
    public function session_resume_updates_current_mode_when_different()
    {
        $quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'chunk_ids' => [],
            'link_id' => 'test-link-resume',
            'question_format' => 'objective',
            'title' => 'Resume Quiz',
        ]);

        // Create session with objective mode
        $session = StudyBuddySession::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'current_chunk_index' => 0,
            'current_mode' => 'objective',
            'progress' => [],
        ]);

        // Resume with theory mode
        $response = $this->postJson(route('studybuddy.startSession'), [
            'quiz_id' => $quiz->id,
            'current_mode' => 'theory',
        ]);

        $response->assertStatus(200);
        $this->assertEquals('theory', $response->json('current_mode'));

        // Verify session was updated in DB
        $session->refresh();
        $this->assertEquals('theory', $session->current_mode);
    }
}
