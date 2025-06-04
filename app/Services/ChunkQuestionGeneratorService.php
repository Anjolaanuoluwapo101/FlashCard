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
     * @param string $format 'objective' or 'theory'
     * @param int|null $startPosition Optional start position to override the model's position
     * @param int|null $chunkSize Optional chunk size to override the default
     * @param bool $generateQuestions Whether to generate questions for the chunk instance created
     * @return FileChunkQuestion|null
     */
    public function findOrCreateChunkAndGenerateQuestions(Model $model, string $format = 'objective', $startPosition = null, ?int $chunkSize = null, bool $generateQuestions = true)
    {
        $start = $model->position ?? 0;
        $chunk = $this->chunkReader->readChunk($model, $chunkSize);
        $format = strtolower($format);

        if ($chunk === null) {
            $model->position = 0;
            $model->save();
            return null;
        }
        $stop = $start + strlen($chunk);

        // Check for existing chunk
        $existing = FileChunkQuestion::where([
            ['file_id', '=', $model->id],
            ['file_type', '=', get_class($model)],
            ['file_hash', '=', $model->hash],
            ['format', '=', $format],
        ])
            ->where('start_position', '<=', $start)
            ->where('stop_position', '>=', $stop)
            ->first();

        $chunkRecord = $existing;
        if (!$existing) {
            $chunkRecord = FileChunkQuestion::create([
                'user_id' => request()->user()->id,
                'file_id' => $model->id,
                'file_type' => get_class($model),
                'file_hash' => $model->hash,
                'start_position' => $start,
                'stop_position' => $stop,
                'format' => $format,
            ]);
        }

        if ($generateQuestions && $chunkRecord) {
            // Use 'exists()' for a fast boolean check
            $hasObjective = ObjectiveQuestion::where('file_chunk_question_id', $chunkRecord->id)->exists();
            $hasTheory = TheoryQuestion::where('file_chunk_question_id', $chunkRecord->id)->exists();
            // Log for debugging
            Log::info('Chunk ID: ' . $chunkRecord->id . ' | Has Objective: ' . ($hasObjective ? 'yes' : 'no') . ' | Has Theory: ' . ($hasTheory ? 'yes' : 'no'));

            if ($format === 'objective' && !$hasObjective) {
                $questions = $this->metaAI->generateObjectiveQuestionsFromText($chunk);
                foreach ($questions as $q) {
                    ObjectiveQuestion::create([
                        'file_chunk_question_id' => $chunkRecord->id,
                        'question' => $q['question'],
                        'answer' => $q['answer'],
                        'options' => $q['options'],
                    ]);
                }
            } elseif ($format === 'theory' && !$hasTheory) {
                $questions = $this->metaAI->generateTheoryQuestionsFromText($chunk);
                foreach ($questions as $q) {
                    TheoryQuestion::create([
                        'file_chunk_question_id' => $chunkRecord->id,
                        'question' => $q['question'],
                        'answer' => $q['answer'],
                    ]);
                }
            }
        }

        return $chunkRecord;
    }

    /**
     * Accepts a FileChunkQuestion record and generates questions if needed.
     * @param FileChunkQuestion $chunkRecord
     * @param string $format 'objective' or 'theory'
     * @param bool $generateQuestions
     * @return FileChunkQuestion
     */
    public function generateQuestionsForChunkRecord(FileChunkQuestion $chunkRecord, string $format = 'objective', bool $generateQuestions = true)
    {
        if (!$generateQuestions || !$chunkRecord) {
            return $chunkRecord;
        }
        $format = strtolower($format);
        $hasObjective = \App\Models\ObjectiveQuestion::where('file_chunk_question_id', $chunkRecord->id)->exists();
        $hasTheory = \App\Models\TheoryQuestion::where('file_chunk_question_id', $chunkRecord->id)->exists();
        // Log for debugging
        Log::info('Chunk ID: ' . $chunkRecord->id . ' | Has Objective: ' . ($hasObjective ? 'yes' : 'no') . ' | Has Theory: ' . ($hasTheory ? 'yes' : 'no'));

        //Obtain the file model from the chunk record
        $fileModel = app($chunkRecord->file_type)::find($chunkRecord->file_id);
        //get the chunk size by subtracting start and stop positions
        $chunkSize = $chunkRecord->stop_position - $chunkRecord->start_position;
        // Only generate if missing
        if ($format === 'objective' && !$hasObjective) {
            $chunkText = $this->chunkReader->readChunk($fileModel, $chunkSize, $chunkRecord->start_position);
            // Generate objective questions from the chunk text
            $questions = $this->metaAI->generateObjectiveQuestionsFromText($chunkText);
            foreach ($questions as $q) {
                \App\Models\ObjectiveQuestion::create([
                    'file_chunk_question_id' => $chunkRecord->id,
                    'question' => $q['question'],
                    'answer' => $q['answer'],
                    'options' => $q['options'],
                ]);
            }
        } elseif ($format === 'theory' && !$hasTheory) {
            $chunkText = $this->chunkReader->readChunk($fileModel, $chunkSize, $chunkRecord->start_position);
            // Generate theory questions from the chunk text
            $questions = $this->metaAI->generateTheoryQuestionsFromText($chunkText);
            foreach ($questions as $q) {
                \App\Models\TheoryQuestion::create([
                    'file_chunk_question_id' => $chunkRecord->id,
                    'question' => $q['question'],
                    'answer' => $q['answer'],
                ]);
            }
        }
        return $chunkRecord;
    }
}
