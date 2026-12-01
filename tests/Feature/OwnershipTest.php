<?php

namespace Tests\Feature;

use App\Factories\FileModelFinder;
use App\Models\FileChunkQuestion;
use App\Models\Module;
use App\Models\ObjectiveQuestion;
use App\Models\Quiz;
use App\Models\StudyBuddySession;
use App\Models\PDF;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OwnershipTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private User $other;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        $this->other = User::factory()->create();
        $this->actingAs($this->user);
    }

    public function test_finder_never_returns_another_users_file(): void
    {
        $foreign = PDF::factory()->create(['user_id' => $this->other->id, 'hash' => 'abc123']);

        $finder = new FileModelFinder();

        $this->assertNull($finder->findByHash('abc123', $this->user->id));
        $this->assertSame($foreign->id, $finder->findByHash('abc123', $this->other->id)->id);
    }

    public function test_create_quiz_rejects_another_users_chunks(): void
    {
        $foreignChunk = FileChunkQuestion::factory()->create(['user_id' => $this->other->id]);

        $this->postJson(route('quiz.generateQuiz'), [
            'chunk_ids' => [$foreignChunk->id],
            'question_format' => 'objective',
            'title' => 'Stolen',
        ])->assertStatus(422)->assertJsonValidationErrors(['chunk_ids.0']);
    }

    public function test_add_file_rejects_another_users_file(): void
    {
        $module = Module::factory()->create(['user_id' => $this->user->id]);
        $foreign = PDF::factory()->create(['user_id' => $this->other->id]);

        $this->postJson(route("module.addFile", $module), ['file_id' => $foreign->id, 'file_type' => 'pdf'])
            ->assertStatus(404);
        $this->assertDatabaseCount('module_files', 0);
    }

    public function test_add_file_accepts_own_file(): void
    {
        $module = Module::factory()->create(['user_id' => $this->user->id]);
        $own = PDF::factory()->create(['user_id' => $this->user->id]);

        $this->postJson(route("module.addFile", $module), ['file_id' => $own->id, 'file_type' => 'pdf'])
            ->assertOk();
    }

    public function test_generate_chunks_rejects_non_file_class(): void
    {
        $this->postJson(route('file.generateChunks'), ['file_id' => 1, 'file_type' => \stdClass::class])
            ->assertStatus(422);
    }

    public function test_generate_chunks_rejects_another_users_file(): void
    {
        $foreign = PDF::factory()->create(['user_id' => $this->other->id]);

        $this->postJson(route('file.generateChunks'), ['file_id' => $foreign->id, 'file_type' => PDF::class])
            ->assertStatus(404)
            ->assertJson(['message' => 'File not found']);
    }

    private function sessionWithForeignQuestion(): array
    {
        $ownChunk = FileChunkQuestion::factory()->create(['user_id' => $this->user->id]);
        $quiz = Quiz::factory()->create(['user_id' => $this->user->id, 'chunk_ids' => [$ownChunk->id]]);
        $session = StudyBuddySession::create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'current_chunk_index' => 0,
            'current_mode' => 'objective',
            'progress' => [],
        ]);
        $foreignChunk = FileChunkQuestion::factory()->create(['user_id' => $this->other->id]);
        $foreignQuestion = ObjectiveQuestion::create([
            'file_chunk_question_id' => $foreignChunk->id,
            'question' => 'Q?',
            'answer' => 'A',
            'options' => ['A' => 'x', 'B' => 'y'],
        ]);

        return [$session, $foreignQuestion];
    }

    public function test_submit_answer_rejects_question_from_another_quiz(): void
    {
        [$session, $foreign] = $this->sessionWithForeignQuestion();

        $this->postJson(route('studybuddy.checkAnswer', [$session->id, $foreign->id]), ['answer' => 'A'])
            ->assertStatus(404);
    }

    public function test_tag_complexity_rejects_question_from_another_quiz(): void
    {
        [$session, $foreign] = $this->sessionWithForeignQuestion();

        $this->postJson(route('studybuddy.tagComplexity', [$session->id, $foreign->id]), ['complexity' => 2])
            ->assertStatus(404);
        $this->assertDatabaseCount('question_complexities', 0);
    }

    public function test_same_hash_allowed_for_different_users_but_not_the_same_user(): void
    {
        PDF::factory()->create(['user_id' => $this->user->id, 'hash' => 'dup']);
        PDF::factory()->create(['user_id' => $this->other->id, 'hash' => 'dup']);

        $this->expectException(QueryException::class);
        PDF::factory()->create(['user_id' => $this->user->id, 'hash' => 'dup']);
    }

    public function test_upload_does_not_return_another_users_existing_file(): void
    {
        Storage::fake('s3');
        $file = UploadedFile::fake()->create('shared.pdf', 10, 'application/pdf');
        $hash = md5($file->getSize() . $file->getMimeType() . md5_file($file->getRealPath()));
        $foreign = PDF::factory()->create(['user_id' => $this->other->id, 'hash' => $hash]);

        $response = $this->postJson(route('file.upload'), ['files' => [$file]]);

        $this->assertStringNotContainsString(
            '"id":' . $foreign->id . ',',
            json_encode($response->json('results'))
        );
        $this->assertSame(1, PDF::where('hash', $hash)->where('user_id', $this->other->id)->count());
    }
}
