<?php

namespace App\Jobs;

use App\Models\QuizAttempt;
use App\Services\GradingService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class GradeQuizJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 300; // 5 minutes

    public function __construct(public QuizAttempt $attempt) {}

    public function handle(GradingService $gradingService): void
    {
        $this->attempt->update(['grading_status' => 'in_progress']);

        try {
            $gradingService->gradeQuizAttempt($this->attempt);

            $this->attempt->update([
                'grading_status' => 'completed',
                'graded_at' => now(),
            ]);

            app(\App\Services\MasteryProgressService::class)->forgetUser($this->attempt->user_id);
        } catch (\Exception $e) {
            Log::error('Quiz grading failed', [
                'attempt_id' => $this->attempt->id,
                'error' => $e->getMessage(),
            ]);

            $this->attempt->update(['grading_status' => 'failed']);
            $this->fail($e);
        }
    }
}