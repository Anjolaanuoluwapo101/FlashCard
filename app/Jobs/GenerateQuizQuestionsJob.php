<?php

namespace App\Jobs;

use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\Quiz;
use App\Models\TheoryQuestion;
use App\Services\ChunkQuestionGeneratorService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

/**
 * Generates the questions for every chunk of a quiz, recording progress on the quiz row
 * so the UI can poll it. Already-generated chunks are skipped, so a retry resumes the work.
 */
class GenerateQuizQuestionsJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 1800;
    public int $tries = 2;

    public function __construct(public Quiz $quiz) {}

    public function handle(ChunkQuestionGeneratorService $generator): void
    {
        // The sync driver runs this inside the web process, which has a PHP execution limit.
        set_time_limit(0);

        $chunkIds = $this->quiz->chunk_ids ?? [];
        $total = count($chunkIds);
        $processed = 0;
        $failed = 0;

        foreach ($chunkIds as $index => $chunkId) {
            $status = $this->generateChunk($generator, $index, (int) $chunkId);
            $processed++;
            if ($status === 'error') {
                $failed++;
            }
            $this->recordProgress($processed, $total, $failed, (int) $chunkId, $status);
        }
    }

    public function failed(\Throwable $e): void
    {
        Log::error('Quiz question generation job failed', ['quiz_id' => $this->quiz->id, 'error' => $e->getMessage()]);
        $total = count($this->quiz->chunk_ids ?? []);
        $this->recordProgress($total, $total, $total, 0, 'error');
    }

    private function generateChunk(ChunkQuestionGeneratorService $generator, int $index, int $chunkId): string
    {
        $format = $this->quiz->question_format === 'mixed'
            ? (($index % 2 === 0) ? 'objective' : 'theory')
            : strtolower($this->quiz->question_format);

        $chunk = FileChunkQuestion::find($chunkId);
        if (!$chunk) {
            Log::error("Chunk ID $chunkId is missing for quiz {$this->quiz->id}");
            return 'error';
        }

        $questionModel = $format === 'theory' ? TheoryQuestion::class : ObjectiveQuestion::class;
        if ($questionModel::where('file_chunk_question_id', $chunkId)->exists()) {
            return 'skipped (already exists)';
        }

        if (!$generator->generateQuestionsForChunkRecord($chunk, $format, true)) {
            Log::error("Error generating questions for chunk ID $chunkId in quiz {$this->quiz->id}");
            return 'error';
        }

        return 'done';
    }

    private function recordProgress(int $processed, int $total, int $failed, int $chunkId, string $status): void
    {
        $this->quiz->generation_progress = json_encode([
            'processed' => $processed,
            'total' => $total,
            'failed' => $failed,
            'chunk_id_just_processed' => $chunkId,
            'status' => $status,
            'timestamp' => time(),
        ]);
        $this->quiz->save();
    }
}
