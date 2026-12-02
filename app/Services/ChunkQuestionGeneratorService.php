<?php

namespace App\Services;

use App\Services\TextFileChunkReader;
use App\Interfaces\AIServiceInterface;
use App\Interfaces\ChunkSummarizerInterface;
use App\Models\FileChunkQuestion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;

class ChunkQuestionGeneratorService
{
    private const LOCK_SECONDS = 600;
    private const LOCK_WAIT_SECONDS = 120;

    protected TextFileChunkReader $chunkReader;
    protected AIServiceInterface $aiService;

    protected ChunkSummarizerInterface $summarizer;

    public function __construct(TextFileChunkReader $chunkReader, AIServiceInterface $aiService, ChunkSummarizerInterface $summarizer)
    {
        $this->chunkReader = $chunkReader;
        $this->aiService = $aiService;
        $this->summarizer = $summarizer;
    }

    // Finds or creates a chunk record and generates questions if needed from model and updates the position of the model.
    /**
     * Finds or creates a chunk record and generates questions if needed.
     * @param Model $model The file model (PDF, PPTX, etc.)
     * @param int|null $startPosition Optional start position to override the model's position
     * @param int|null $chunkSize Optional chunk size to override the default
     * @param bool $generateQuestions Whether to generate questions for the chunk instance created
     * @param int|null $quizId The quiz id to bind generated questions to
     * @param string $format The question format (optional, defaults to 'objective')
     * @return FileChunkQuestion|null
     */
    // public function findOrCreateChunkAndGenerateQuestions(Model $model, $startPosition = null, ?int $chunkSize = null, bool $generateQuestions = true, ?int $quizId = null, string $format = 'objective')
    // {
    //     $chunkRecord = $this->findOrCreateChunk($model, $startPosition, $chunkSize);
    //     if ($generateQuestions && $chunkRecord) {
    //         $this->generateQuestionsForChunkRecord($chunkRecord, $format, true, $quizId);
    //     }
    //     return $chunkRecord;
    // }

    /**
     * Finds or creates a chunk record. Does NOT assign or store format. Questions are generated for the chunk based on user input format.
     * @param Model $model The file model (PDF, PPTX, etc.)
     * @param int|null $startPosition Optional start position to override the model's position
     * @param int|null $chunkSize Optional chunk size to override the default
     * @return FileChunkQuestion|null
     * Returns null if no chunk is found
     */
    public function findOrCreateChunk(Model $model, $startPosition = null, ?int $chunkSize = null)
    {
        $start = (int) ($startPosition ?? ($model->position ?? 0));

        // Any recorded chunk that already contains this position is reused as-is. Re-chunking with a
        // different CHUNK_MAX_SIZE would otherwise create records that overlap the existing ones.
        $existing = FileChunkQuestion::where([
            ['file_id', '=', $model->id],
            ['file_type', '=', get_class($model)],
            ['file_hash', '=', $model->hash],
        ])
            ->where('start_position', '<=', $start)
            ->where('stop_position', '>', $start)
            ->orderBy('start_position')
            ->first();

        if ($existing) {
            $model->position = $existing->stop_position;
            $model->save();
            return $existing;
        }

        $chunk = $this->chunkReader->readChunk($model, $chunkSize, $start);
        if ($chunk === null) {
            $model->position = 0;
            $model->save();
            return null;
        }
        $stop = $start + strlen($chunk);

        $summary = $this->summarizer->summarize($chunk);

        return FileChunkQuestion::create([
            'user_id' => $model->user_id,
            'file_id' => $model->id,
            'file_type' => get_class($model),
            'file_hash' => $model->hash,
            'start_position' => $start,
            'stop_position' => $stop,
            'summary' => $summary,
        ]);
    }

    /**
     * Generates questions of one format for a chunk, once.
     *
     * Returns the chunk only when questions of that format exist afterwards, so
     * callers can trust a truthy result; false means nothing usable was produced.
     * A per-chunk lock stops two requests from inserting the same set twice, and
     * the rows go in as one transaction so a failure never leaves a partial set.
     *
     * @param FileChunkQuestion $chunkRecord
     * @param string $format 'objective' or 'theory'
     * @param bool $generateQuestions
     * @param int|null $quizId The quiz ID to bind generated questions to
     * @return FileChunkQuestion|false
     */
    public function generateQuestionsForChunkRecord(FileChunkQuestion $chunkRecord, string $format = 'objective', bool $generateQuestions = true, ?int $quizId = null)
    {
        if (!$generateQuestions) {
            return $chunkRecord;
        }

        $format = strtolower($format);
        if (!in_array($format, ['objective', 'theory'], true)) {
            Log::error("generateQuestionsForChunkRecord: unsupported format '{$format}'");
            return false;
        }

        try {
            return Cache::lock("chunk-questions:{$chunkRecord->id}:{$format}", self::LOCK_SECONDS)
                ->block(self::LOCK_WAIT_SECONDS, fn () => $this->generateLocked($chunkRecord, $format));
        } catch (LockTimeoutException $e) {
            Log::warning("Gave up waiting for another generation of chunk {$chunkRecord->id} ({$format})");
            return false;
        } catch (\Throwable $e) {
            // Throwable, not Exception: a malformed AI reply can raise a TypeError.
            Log::error("Error at generateQuestionsForChunkRecord: " . $e->getMessage());
            return false;
        }
    }

    /**
     * @return FileChunkQuestion|false
     */
    private function generateLocked(FileChunkQuestion $chunkRecord, string $format)
    {
        $questionModel = $format === 'objective' ? ObjectiveQuestion::class : TheoryQuestion::class;

        // Re-checked under the lock: another request may have finished while we waited.
        if ($questionModel::where('file_chunk_question_id', $chunkRecord->id)->exists()) {
            return $chunkRecord;
        }

        $fileModel = $chunkRecord->file_type::find($chunkRecord->file_id);
        if (!$fileModel) {
            Log::warning("Chunk {$chunkRecord->id}: source file no longer exists");
            return false;
        }

        $chunkText = $this->chunkReader->readRange(
            $fileModel,
            $chunkRecord->start_position,
            $chunkRecord->stop_position - $chunkRecord->start_position
        );
        if ($chunkText === null || trim($chunkText) === '') {
            Log::warning("Chunk {$chunkRecord->id}: no readable text in range");
            return false;
        }

        $questions = $format === 'objective'
            ? $this->aiService->generateObjectiveQuestionsFromText($chunkText)
            : $this->aiService->generateTheoryQuestionsFromText($chunkText);

        if ($questions === []) {
            Log::warning("Chunk {$chunkRecord->id}: AI returned no usable {$format} questions");
            return false;
        }

        DB::transaction(function () use ($questions, $questionModel, $chunkRecord, $format): void {
            foreach ($questions as $q) {
                $row = [
                    'file_chunk_question_id' => $chunkRecord->id,
                    'question' => $q['question'],
                    'answer' => $q['answer'],
                ];
                if ($format === 'objective') {
                    $row['options'] = $q['options'];
                }
                $questionModel::create($row);
            }
        });
        Log::info("Generated {$format} questions for chunk ID {$chunkRecord->id}", ['count' => count($questions)]);

        return $chunkRecord;
    }

    /**
     * Generate all chunks for a file model, resetting position and returning all chunk records.
     * This does NOT generate questions, only chunk records.
     * @param Model $fileModel
     * @param int $chunkSize
     * @return array<FileChunkQuestion>
     * Returns null if no more chunks can be generated(end of file) reached
     */
    public function generateAllChunksForFile(Model $fileModel, ?int $chunkSize = null): array
    {
        try {
            // Reset position to 0 to start chunking from beginning
            $fileModel->position = 0;
            $fileModel->save();

            $chunks = [];
            while (true) {
                // Only create chunk records, do not generate questions or assign format
                $chunk = $this->findOrCreateChunk($fileModel, null, $chunkSize);
                if ($chunk === null) {
                    break;
                }
                $chunks[] = $chunk;
                // Move fileModel position forward for next chunk
                $fileModel->position = $chunk->stop_position;
                $fileModel->save();
            }
            return $chunks;
        } catch (\Throwable $e) {
            Log::error("Error generating chunks for file: " . $e->getMessage());
            return [];
        }
    }
}
