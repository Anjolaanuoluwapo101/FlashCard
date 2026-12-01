<?php

namespace Tests\Feature;

use App\Jobs\GradeQuizJob;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\QuizResponse;
use App\Models\TheoryQuestion;
use App\Models\User;
use App\Services\FileConversionService;
use App\Services\GradingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class AsyncGradingAndConversionTest extends TestCase
{
    use RefreshDatabase;

    public function test_objective_grading_runs_without_touching_theory_responses(): void
    {
        $attempt = QuizAttempt::factory()->create();
        $theory = QuizResponse::factory()->create([
            'quiz_attempt_id' => $attempt->id,
            'question_id' => TheoryQuestion::factory()->create()->id,
            'question_type' => 'theory',
            'user_answer' => ['answer_text' => 'x'],
            'score' => 0,
            'is_correct' => null,
        ]);

        app(GradingService::class)->gradeObjectiveResponses($attempt);

        $this->assertNull($theory->fresh()->is_correct);
    }

    public function test_grade_job_is_queued_not_run_inline(): void
    {
        Queue::fake();
        GradeQuizJob::dispatch(QuizAttempt::factory()->create());

        Queue::assertPushed(GradeQuizJob::class);
    }

    public function test_conversion_is_skipped_without_a_configured_url(): void
    {
        config(['services.file_conversion.base_url' => null]);
        Http::preventStrayRequests();

        $file = UploadedFile::fake()->create('a.docx', 1);

        $this->assertNull((new FileConversionService())->convertToPdf($file, 'a.docx'));
    }
}
