<?php

namespace Tests\Feature;

use App\Jobs\GradeQuizJob;
use App\Models\FileChunkQuestion;
use App\Models\Module;
use App\Models\ModuleFile;
use App\Models\ObjectiveQuestion;
use App\Models\PDF;
use App\Models\QuestionComplexity;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\StudyBuddySession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Batch6AndLowPriorityTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        $this->actingAs($this->user);
    }

    public function test_resubmitting_the_same_answer_does_not_move_complexity_again(): void
    {
        $module = Module::factory()->create(['user_id' => $this->user->id]);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::factory()->create(['module_id' => $module->id, 'file_type' => 'pdf', 'file_id' => $pdf->id]);
        $chunk = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => 'App\Models\PDF',
        ]);
        $question = ObjectiveQuestion::factory()->create(['file_chunk_question_id' => $chunk->id, 'answer' => 'right']);
        QuestionComplexity::factory()->create([
            'user_id' => $this->user->id,
            'question_id' => $question->id,
            'question_type' => 'objective',
            'complexity' => 3,
        ]);
        $quiz = Quiz::factory()->create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'resubmit-link',
            'question_format' => 'objective',
        ]);
        $session = StudyBuddySession::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'current_chunk_index' => 0,
            'current_mode' => 'objective',
            'progress' => [],
        ]);
        $url = route('studybuddy.checkAnswer', ['sessionId' => $session->id, 'questionId' => $question->id]);

        $this->postJson($url, ['answer' => 'wrong'])->assertOk();
        $this->postJson($url, ['answer' => 'wrong'])->assertOk();

        $this->assertSame(2, (int) QuestionComplexity::where('question_id', $question->id)->value('complexity'));
    }

    public function test_quiz_list_links_the_latest_submitted_attempt(): void
    {
        $quiz = Quiz::factory()->create(['user_id' => $this->user->id, 'allow_retake' => true]);
        QuizAttempt::factory()->create(['user_id' => $this->user->id, 'quiz_id' => $quiz->id, 'status' => 'submitted']);
        $latest = QuizAttempt::factory()->create(['user_id' => $this->user->id, 'quiz_id' => $quiz->id, 'status' => 'submitted']);

        $payload = $this->getJson(route('quiz.getAll'))->assertOk()->getContent();

        $this->assertStringContainsString((string) $latest->id, $payload);
        $this->assertStringNotContainsString('"attempt_id":' . ($latest->id - 1), $payload);
    }

    public function test_a_failed_grading_job_does_not_stay_in_progress(): void
    {
        $quiz = Quiz::factory()->create(['user_id' => $this->user->id]);
        $attempt = QuizAttempt::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'grading_status' => 'in_progress',
        ]);

        (new GradeQuizJob($attempt))->failed(new \RuntimeException('killed'));

        $this->assertSame('failed', $attempt->fresh()->grading_status);
    }

    public function test_oversized_notes_and_negative_pages_are_rejected(): void
    {
        $base = ['file_key' => 'pdf-1', 'page_index' => 0, 'content' => 'ok'];

        $this->postJson('/read-buddy/notes', ['content' => str_repeat('a', 10001)] + $base)
            ->assertStatus(422)->assertJsonValidationErrors('content');
        $this->postJson('/read-buddy/notes', ['page_index' => -1] + $base)
            ->assertStatus(422)->assertJsonValidationErrors('page_index');
        $this->postJson('/read-buddy/drawings', ['file_key' => 'pdf-1', 'page_index' => 0, 'paths' => array_fill(0, 5001, [])])
            ->assertStatus(422)->assertJsonValidationErrors('paths');
    }

    public function test_user_endpoint_returns_only_basic_fields(): void
    {
        $this->actingAs($this->user, 'sanctum');

        $json = $this->getJson('/user')->assertOk()->json();

        $this->assertSame(['email', 'id', 'name'], collect(array_keys($json))->sort()->values()->all());
    }

    public function test_shared_props_no_longer_include_a_quote(): void
    {
        $this->get('/dashboard')->assertInertia(fn ($page) => $page->missing('quote'));
    }

    public function test_file_list_hides_internal_storage_paths(): void
    {
        PDF::factory()->create(['user_id' => $this->user->id]);

        $json = $this->getJson('/file/list')->assertOk()->json();

        $this->assertArrayNotHasKey('stored_text_file_path', $json['pdfs'][0]);
        $this->assertArrayNotHasKey('stored_pdf_file_path', $json['pdfs'][0]);
    }

    public function test_account_deletion_still_removes_stored_files_after_the_rows(): void
    {
        Storage::fake(config('filesystems.default'));
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        Storage::put($pdf->stored_text_file_path, 'text');

        $this->delete('/settings/profile', ['password' => 'password'])->assertRedirect('/');

        Storage::assertMissing($pdf->stored_text_file_path);
        $this->assertSame(0, PDF::count());
    }
}
