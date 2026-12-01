<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Quiz;
use App\Models\FileChunkQuestion;
use App\Models\PDF;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class QuizWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();
        // Create a user for authentication
        $this->user = User::factory()->create();
        $this->actingAs($this->user);
    }

    public function testListUserFiles()
    {
        // Create some FileChunkQuestion records for the user
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        FileChunkQuestion::factory()->create(['user_id' => $this->user->id, 'file_id' => $pdf->id, 'file_type' => PDF::class]);
        FileChunkQuestion::factory()->create(['user_id' => $this->user->id, 'file_id' => $pdf->id, 'file_type' => PDF::class]);

        $response = $this->getJson(route('file.list'));

        $response->assertStatus(200)
            ->assertJsonStructure(['pdfs', 'ppts', 'pptxs', 'docs', 'docxs']);
    }

    public function testGenerateChunks()
    {
        // Create a dummy file model instance (e.g. PDF)
        $file = PDF::factory()->create(['user_id' => $this->user->id]);

        // Create the actual text file in storage so chunking can work
        Storage::fake('s3');
        Storage::disk('s3')->put($file->stored_text_file_path, 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ' . str_repeat('Sed do eiusmod tempor incididunt. ', 50));

        $response = $this->postJson(route('file.generateChunks'), [
            'file_id' => $file->id,
            'file_type' => get_class($file),
            'format' => 'objective',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure(['chunks']);
    }

    public function testCreateQuiz()
    {
        // Create a real PDF and chunks linked to it
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        Storage::fake('s3');
        Storage::disk('s3')->put($pdf->stored_text_file_path, 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ' . str_repeat('Sed do eiusmod tempor incididunt. ', 50));
        $chunk1 = FileChunkQuestion::factory()->create(['user_id' => $this->user->id, 'file_id' => $pdf->id, 'file_type' => PDF::class]);
        $chunk2 = FileChunkQuestion::factory()->create(['user_id' => $this->user->id, 'file_id' => $pdf->id, 'file_type' => PDF::class]);

        $response = $this->postJson(route('quiz.generateQuiz'), [
            'chunk_ids' => [$chunk1->id, $chunk2->id],
            'passcode' => 'secret',
            'question_format' => 'mixed',
            'time_limit' => 30,
            'title' => 'Test Quiz',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure(['quiz' => ['id', 'link_id', 'chunk_ids']])
            ->assertJsonMissingPath('quiz.passcode');
    }

    public function testGetQuizQuestions()
    {
        // Create a real PDF and chunks linked to it
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        $chunk1 = FileChunkQuestion::factory()->create(['user_id' => $this->user->id, 'file_id' => $pdf->id, 'file_type' => PDF::class]);
        $chunk2 = FileChunkQuestion::factory()->create(['user_id' => $this->user->id, 'file_id' => $pdf->id, 'file_type' => PDF::class]);

        $quiz = Quiz::create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk1->id, $chunk2->id],
            'link_id' => Str::uuid()->toString(),
            'question_format' => 'mixed',
            'title' => 'Test Quiz',
            'start_time' => now()->subMinute(),
            'end_time' => now()->addMinute(),
        ]);

        $response = $this->postJson(route('quiz.getQuestions', ['linkId' => $quiz->link_id]), [
            'chunk_index' => 0,
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure(['quiz', 'chunk', 'page', 'total_questions', 'progress']);
    }
}
