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
use Illuminate\Foundation\Testing\RefreshDatabase;

class DashboardTest extends TestCase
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
    public function dashboard_returns_module_data_with_progress()
    {
        // Create a module with a PDF file and chunks
        $module = Module::factory()->create([
            'user_id' => $this->user->id,
            'name' => 'Biology 101',
        ]);

        $pdf = PDF::factory()->create([
            'user_id' => $this->user->id,
        ]);

        ModuleFile::factory()->create([
            'module_id' => $module->id,
            'file_type' => 'pdf',
            'file_id' => $pdf->id,
        ]);

        // Create 2 chunks with questions
        $chunk1 = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => 'App\Models\PDF',
        ]);
        $chunk2 = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => 'App\Models\PDF',
        ]);

        // Chunk 1: 2 questions, both mastered (complexity 3)
        $objQ1 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk1->id,
        ]);
        $objQ2 = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk1->id,
        ]);
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $objQ1->id,
            'question_type' => 'objective',
            'complexity' => 3,
        ]);
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $objQ2->id,
            'question_type' => 'objective',
            'complexity' => 3,
        ]);

        // Chunk 2: 1 question, weak (complexity 1)
        $theoryQ = TheoryQuestion::factory()->create([
            'file_chunk_question_id' => $chunk2->id,
        ]);
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $theoryQ->id,
            'question_type' => 'theory',
            'complexity' => 1,
        ]);

        $response = $this->getJson('/dashboard/data');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'modules' => [
                    '*' => [
                        'id', 'name', 'description', 'file_count',
                        'progress_percent', 'last_studied_at',
                    ],
                ],
                'in_progress_draft',
                'recent_attempts',
                'weak_areas',
            ]);
    }

    /** @test */
    public function dashboard_shows_in_progress_draft()
    {
        $quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'title' => 'My In-Progress Quiz',
        ]);

        QuestionDraft::factory()->create([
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
    public function dashboard_shows_recent_attempts()
    {
        $quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'title' => 'Recent Quiz',
        ]);

        QuizAttempt::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'status' => 'submitted',
            'submitted_at' => now(),
            'total_score' => 85.00,
        ]);

        $response = $this->getJson('/dashboard/data');

        $response->assertStatus(200)
            ->assertJsonCount(1, 'recent_attempts')
            ->assertJsonFragment([
                'quiz_title' => 'Recent Quiz',
                'status' => 'submitted',
                'total_score' => '85.00',
            ]);
    }

    /** @test */
    public function dashboard_shows_weak_areas()
    {
        $module = Module::factory()->create([
            'user_id' => $this->user->id,
            'name' => 'Weak Module',
        ]);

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
            'summary' => 'Cell structure basics',
        ]);

        // Create a weak question (complexity 1)
        $objectiveQuestion = ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
        ]);
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $objectiveQuestion->id,
            'question_type' => 'objective',
            'complexity' => 1,
        ]);

        $response = $this->getJson('/dashboard/data');

        $response->assertStatus(200)
            ->assertJsonCount(1, 'weak_areas')
            ->assertJsonFragment([
                'module_name' => 'Weak Module',
                'weak_question_count' => 1,
            ]);
    }

    /** @test */
    public function dashboard_shows_empty_state_when_no_modules()
    {
        $response = $this->getJson('/dashboard/data');

        $response->assertStatus(200)
            ->assertJson([
                'modules' => [],
                'in_progress_draft' => null,
                'recent_attempts' => [],
                'weak_areas' => [],
            ]);
    }
}
