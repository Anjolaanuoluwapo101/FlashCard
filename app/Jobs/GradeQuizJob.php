<?php

namespace App\Jobs;

use Illuminate\Queue\Jobs\SyncJob;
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
    public int $tries = 3;

    // Gives a rate-limited or briefly down provider time to recover before theory answers are retried.
    private const RETRY_DELAY_SECONDS = 120;

    public function __construct(public QuizAttempt $attempt) {}

    public function handle(GradingService $gradingService): void
    {
        $this->attempt->update(['grading_status' => 'in_progress']);

        try {
            $pending = $gradingService->gradeQuizAttempt($this->attempt);

            // On a real queue, try the failed theory answers again later; a sync job cannot be re-run by releasing it.
            if ($pending > 0 && $this->job && !($this->job instanceof SyncJob) && $this->attempts() < $this->tries) {
                $this->attempt->update(['grading_status' => 'pending']);
                $this->release(self::RETRY_DELAY_SECONDS);
                return;
            }

            $this->attempt->update([
                'grading_status' => $pending > 0 ? 'needs_review' : 'completed',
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

    /**
     * Called by the queue when the job times out, is killed, or runs out of tries, cases where handle()'s
     * catch never runs. Without it the attempt would stay in_progress and the results page would poll forever.
     */
    public function failed(\Throwable $e): void
    {
        Log::error('Quiz grading job failed', ['attempt_id' => $this->attempt->id, 'error' => $e->getMessage()]);
        $this->attempt->update(['grading_status' => 'failed']);
    }
}