<?php

namespace App\Services;

use App\Services\TextFileChunkReader;
use App\Services\MetaAIService;
use App\Models\FileChunkQuestion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Log;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;

class ChunkQuestionGeneratorService
{
    protected TextFileChunkReader $chunkReader;
    protected MetaAIService $metaAI;

    public function __construct(TextFileChunkReader $chunkReader, MetaAIService $metaAI)
    {
        $this->chunkReader = $chunkReader ?? new TextFileChunkReader(1000); // Default chunk size of 1000 characters
        // Use the provided MetaAIService instance or create a new one
        $this->metaAI = $metaAI ?? MetaAIService::getInstance();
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
        $start = $startPosition ?? ($model->position ?? 0);
        $chunk = $this->chunkReader->readChunk($model, $chunkSize);
        if ($chunk === null) {
            $model->position = 0;
            $model->save();
            return null;
        }
        $stop = $start + strlen($chunk);

        // Check for existing chunk preventing duplicates
        $existing = FileChunkQuestion::where([
            ['file_id', '=', $model->id],
            ['file_type', '=', get_class($model)],
            ['file_hash', '=', $model->hash],
        ])
            ->where('start_position', '<=', $start)
            ->where('stop_position', '>=', $stop)
            ->first();

        if ($existing) {
            return $existing;
        }
        return FileChunkQuestion::create([
            'user_id' => request()->user()->id,
            'file_id' => $model->id,
            'file_type' => get_class($model),
            'file_hash' => $model->hash,
            'start_position' => $start,
            'stop_position' => $stop,
        ]);
    }

    /**
     * Accepts a FileChunkQuestion record and generates questions if needed.
     * @param FileChunkQuestion $chunkRecord
     * @param string $format 'objective' or 'theory'
     * @param bool $generateQuestions
     * @param int|null $quizId The quiz ID to bind generated questions to
     * @return FileChunkQuestion
     */
    public function generateQuestionsForChunkRecord(FileChunkQuestion $chunkRecord, string $format = 'objective', bool $generateQuestions = true, ?int $quizId = null)
    {
        if (!$generateQuestions || !$chunkRecord) {
            return $chunkRecord;
        }
        $format = strtolower($format);

        try {
            // Check for existing questions for this chunk and quiz
            $hasObjective = ObjectiveQuestion::where('file_chunk_question_id', $chunkRecord->id)
                ->where(function ($q) use ($quizId) {
                    $q->where('quiz_id', $quizId)->orWhereNull('quiz_id');
                })
                ->exists();
            $hasTheory = TheoryQuestion::where('file_chunk_question_id', $chunkRecord->id)
                ->where(function ($q) use ($quizId) {
                    $q->where('quiz_id', $quizId)->orWhereNull('quiz_id');
                })
                ->exists();

            //When a quiz is deleted, all questions whether theory or objective have their quiz_id set to null
            //This checks if there are any questions(generated for that particular chunk) with a null quiz_id and rebinds them to this quiz
            // Rebind questions with quiz_id null to this quiz if found
            if ($format === 'objective') {
                $unbound = ObjectiveQuestion::where('file_chunk_question_id', $chunkRecord->id)
                    ->whereNull('quiz_id')->get();

                foreach ($unbound as $q) {
                    $q->quiz_id = $quizId;
                    $q->save();
                }

                //check if unbound questions exist
                if (!$unbound->isEmpty()) {
                    return $chunkRecord;
                }
            } elseif ($format === 'theory') {
                $unbound = TheoryQuestion::where('file_chunk_question_id', $chunkRecord->id)
                    ->whereNull('quiz_id')->get();
                foreach ($unbound as $q) {
                    $q->quiz_id = $quizId;
                    $q->save();
                }

                //check if unbound questions exist
                if (!$unbound->isEmpty()) {
                    return $chunkRecord;
                }
            }

            // Obtain the file model from the chunk record
            $fileModel = app($chunkRecord->file_type)::find($chunkRecord->file_id);
            $chunkSize = $chunkRecord->stop_position - $chunkRecord->start_position;

            // Only generate if missing (no questions for this chunk and quiz)
            if ($format === 'objective' && !$hasObjective) {
                $chunkText = $this->chunkReader->readChunk($fileModel, $chunkSize, $chunkRecord->start_position);
                $questions = $this->metaAI->generateObjectiveQuestionsFromText($chunkText);
                foreach ($questions as $q) {
                    ObjectiveQuestion::create([
                        'file_chunk_question_id' => $chunkRecord->id,
                        'question' => $q['question'],
                        'answer' => $q['answer'],
                        'options' => $q['options'],
                        'quiz_id' => $quizId,
                    ]);
                }
            } elseif ($format === 'theory' && !$hasTheory) {
                $chunkText = $this->chunkReader->readChunk($fileModel, $chunkSize, $chunkRecord->start_position);
                $questions = $this->metaAI->generateTheoryQuestionsFromText($chunkText);
                foreach ($questions as $q) {
                    TheoryQuestion::create([
                        'file_chunk_question_id' => $chunkRecord->id,
                        'question' => $q['question'],
                        'answer' => $q['answer'],
                        'quiz_id' => $quizId,
                    ]);
                }
            }
        } catch (\Exception $e) {
            Log::error("Error at generateQuestionsForChunkRecord: " . $e->getMessage());
            return false;
        }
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
    public function generateAllChunksForFile(Model $fileModel, int $chunkSize = 1000): array
    {
        try{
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
        }catch(\Exception $e){
            Log::error("Error at generateAllChunksForFile: " . $e->getMessage());
            return [];
        }
    }
}
