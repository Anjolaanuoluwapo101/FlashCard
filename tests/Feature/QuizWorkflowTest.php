<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Quiz;
use App\Models\FileChunkQuestion;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
        FileChunkQuestion::factory()->create(['user_id' => $this->user->id]);
        FileChunkQuestion::factory()->create(['user_id' => $this->user->id]);

        $response = $this->getJson(route('file.list'));

        $response->assertStatus(200)
            ->assertJsonStructure(['files']);
    }

    public function testGenerateChunks()
    {
        // Create a dummy file model instance (e.g. PDF)
        $file = \App\Models\PDF::factory()->create(['user_id' => $this->user->id]);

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
        // Create some chunk instances
        $chunk1 = FileChunkQuestion::factory()->create(['user_id' => $this->user->id]);
        $chunk2 = FileChunkQuestion::factory()->create(['user_id' => $this->user->id]);

        $response = $this->postJson(route('quiz.create'), [
            'chunk_ids' => [$chunk1->id, $chunk2->id],
            'passcode' => 'secret',
            'question_format' => 'mixed',
            'time_limit' => 30,
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure(['quiz' => ['id', 'link_id', 'passcode', 'chunk_ids']]);
    }

    public function testGetQuizQuestions()
    {
        // Create quiz with chunks
        $chunk1 = FileChunkQuestion::factory()->create(['user_id' => $this->user->id]);
        $chunk2 = FileChunkQuestion::factory()->create(['user_id' => $this->user->id]);

        $quiz = Quiz::create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk1->id, $chunk2->id],
            'link_id' => Str::uuid()->toString(),
            'question_format' => 'mixed',
            'start_time' => now()->subMinute(),
            'end_time' => now()->addMinute(),
        ]);

        $response = $this->postJson(route('quiz.getQuestions', ['linkId' => $quiz->link_id]), [
            'chunk_index' => 0,
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure(['chunk', 'chunk_ids', 'chunk_index', 'total_chunks']);
    }
}
