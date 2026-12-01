<?php

namespace Tests\Feature;

use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\PDF;
use App\Models\Quiz;
use App\Models\TheoryQuestion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class DataLeakTest extends TestCase
{
    use RefreshDatabase;

    private function makeQuiz(User $owner, ?string $passcode = null): Quiz
    {
        $pdf = PDF::factory()->create(['user_id' => $owner->id]);
        $chunk = FileChunkQuestion::factory()->create([
            'user_id' => $owner->id,
            'file_id' => $pdf->id,
            'file_type' => PDF::class,
        ]);

        return Quiz::create([
            'user_id' => $owner->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => Str::uuid()->toString(),
            'question_format' => 'mixed',
            'title' => 'Leak Quiz',
            'passcode' => $passcode,
            'start_time' => now()->subMinute(),
            'end_time' => now()->addHour(),
        ]);
    }

    public function test_question_models_never_serialize_answer(): void
    {
        $chunkId = FileChunkQuestion::factory()->create()->id;
        $objective = ObjectiveQuestion::create([
            'file_chunk_question_id' => $chunkId,
            'question' => 'Q?',
            'answer' => 'A',
            'options' => ['A' => 'x', 'B' => 'y'],
        ]);
        $theory = TheoryQuestion::create([
            'file_chunk_question_id' => $chunkId,
            'question' => 'Q?',
            'answer' => 'secret',
        ]);

        $this->assertArrayNotHasKey('answer', $objective->toArray());
        $this->assertArrayNotHasKey('answer', $theory->toArray());
        // Server-side grading still needs the raw attribute.
        $this->assertSame('A', $objective->answer);
    }

    public function test_quiz_never_serializes_passcode_hash(): void
    {
        $quiz = $this->makeQuiz(User::factory()->create(), 'hash-me');

        $this->assertArrayNotHasKey('passcode', $quiz->toArray());
    }

    public function test_user_cannot_start_study_session_on_another_users_quiz(): void
    {
        $owner = User::factory()->create();
        $quiz = $this->makeQuiz($owner, 'secret');
        $intruder = User::factory()->create();

        $this->actingAs($intruder)
            ->postJson(route('studybuddy.startSession'), [
                'quiz_id' => $quiz->id,
                'current_mode' => 'objective',
            ])
            ->assertStatus(403);
    }

    public function test_quiz_chunk_progress_round_trips_as_array(): void
    {
        $quiz = $this->makeQuiz(User::factory()->create());
        $progress = [['chunk_id' => 1, 'start_position' => 0, 'stop_position' => 10, 'questions_generated' => true]];

        $quiz->chunk_progress = $progress;
        $quiz->save();

        $this->assertSame($progress, $quiz->fresh()->chunk_progress);
    }
}
