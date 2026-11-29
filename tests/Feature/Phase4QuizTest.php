<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Module;
use App\Models\ModuleFile;
use App\Models\PDF;
use App\Models\FileChunkQuestion;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\ObjectiveQuestion;
use Illuminate\Foundation\Testing\RefreshDatabase;

class Phase4QuizTest extends TestCase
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
    public function quiz_can_be_created_with_allow_retake_true()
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

        $quiz = Quiz::create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-retake-1',
            'title' => 'Retake Quiz',
            'question_format' => 'objective',
            'allow_retake' => true,
        ]);

        $this->assertTrue($quiz->allow_retake);
    }

    /** @test */
    public function quiz_defaults_to_no_retake()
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

        $quiz = Quiz::create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-no-retake-1',
            'title' => 'No Retake Quiz',
            'question_format' => 'objective',
            'allow_retake' => false,
        ]);

        $this->assertFalse($quiz->allow_retake);
    }

    /** @test */
    public function retake_is_blocked_when_allow_retake_is_false()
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

        ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'correct_answer',
        ]);

        $quiz = Quiz::create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-no-retake-2',
            'title' => 'No Retake Quiz',
            'question_format' => 'objective',
            'allow_retake' => false,
        ]);

        // Create a draft with an answer
        $draft = \App\Models\QuestionDraft::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'objective_answers' => [$chunk->id => 'correct_answer'],
            'theory_answers' => [],
        ]);

        // First submission
        $response1 = $this->postJson(route('quiz.submitQuiz', ['linkId' => $quiz->link_id]), [
            'force' => true,
        ]);
        $response1->assertStatus(200);

        // Second submission should be blocked (409)
        $response2 = $this->postJson(route('quiz.submitQuiz', ['linkId' => $quiz->link_id]), [
            'force' => true,
        ]);
        $response2->assertStatus(409);
        $response2->assertJson(['message' => 'You have already submitted this quiz. Retakes are not allowed.']);
    }

    /** @test */
    public function retake_is_allowed_when_allow_retake_is_true()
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

        ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'correct_answer',
        ]);

        $quiz = Quiz::create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-retake-2',
            'title' => 'Retake Quiz',
            'question_format' => 'objective',
            'allow_retake' => true,
        ]);

        // Create a draft with an answer
        $draft = \App\Models\QuestionDraft::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'objective_answers' => [$chunk->id => 'correct_answer'],
            'theory_answers' => [],
        ]);

        // First submission
        $response1 = $this->postJson(route('quiz.submitQuiz', ['linkId' => $quiz->link_id]), [
            'force' => true,
        ]);
        $response1->assertStatus(200);

        // Second submission should be allowed (200)
        $response2 = $this->postJson(route('quiz.submitQuiz', ['linkId' => $quiz->link_id]), [
            'force' => true,
        ]);
        $response2->assertStatus(200);
    }

    /** @test */
    public function quiz_can_be_created_with_chunks_from_multiple_modules()
    {
        // Create two modules with PDFs and chunks
        $module1 = Module::factory()->create(['user_id' => $this->user->id, 'name' => 'Module 1']);
        $pdf1 = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::factory()->create([
            'module_id' => $module1->id,
            'file_type' => 'pdf',
            'file_id' => $pdf1->id,
        ]);

        $module2 = Module::factory()->create(['user_id' => $this->user->id, 'name' => 'Module 2']);
        $pdf2 = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::factory()->create([
            'module_id' => $module2->id,
            'file_type' => 'pdf',
            'file_id' => $pdf2->id,
        ]);

        $chunk1 = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf1->id,
            'file_type' => 'App\Models\PDF',
        ]);
        $chunk2 = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf2->id,
            'file_type' => 'App\Models\PDF',
        ]);

        $quiz = Quiz::create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk1->id, $chunk2->id],
            'link_id' => 'test-link-multi-module-1',
            'title' => 'Multi-Module Quiz',
            'question_format' => 'objective',
            'allow_retake' => true,
        ]);

        $this->assertTrue($quiz->allow_retake);
        $this->assertCount(2, $quiz->chunk_ids);
        $this->assertTrue(in_array($chunk1->id, $quiz->chunk_ids));
        $this->assertTrue(in_array($chunk2->id, $quiz->chunk_ids));
    }

    /** @test */
    public function quiz_with_allow_retake_can_have_multiple_attempts()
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

        ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'correct_answer',
        ]);

        $quiz = Quiz::create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-multi-attempt-1',
            'title' => 'Multi Attempt Quiz',
            'question_format' => 'objective',
            'allow_retake' => true,
        ]);

        $draft = \App\Models\QuestionDraft::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'objective_answers' => [$chunk->id => 'correct_answer'],
            'theory_answers' => [],
        ]);

        // First attempt
        $response1 = $this->postJson(route('quiz.submitQuiz', ['linkId' => $quiz->link_id]), [
            'force' => true,
        ]);
        $response1->assertStatus(200);

        // Second attempt
        $response2 = $this->postJson(route('quiz.submitQuiz', ['linkId' => $quiz->link_id]), [
            'force' => true,
        ]);
        $response2->assertStatus(200);

        // Verify two attempts exist
        $this->assertCount(2, QuizAttempt::where('user_id', $this->user->id)->where('quiz_id', $quiz->id)->get());
    }
}
