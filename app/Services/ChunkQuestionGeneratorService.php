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

    /**
     * Reads the next chunk, generates questions, and stores the result with chunk positions.
     * @param Model $model The file model (PDF, PPTX, etc.)
     * @param string $format 'objective' or 'theory'
     * @param int|null $chunkSize Optional chunk size to override the default
     * @return FileChunkQuestion|null
     */
    public function generateQuestionsForNextChunk(Model $model, string $format = 'objective', ?int $chunkSize = null)
    {
        $start = $model->position ?? 0;
        $chunk = $this->chunkReader->readChunk($model, $chunkSize);  // Pass chunk size
        if ($chunk === null) {
            return null; // End of file
        }
        $stop = $model->position ?? ($start + strlen($chunk));
        if ($format === 'objective') {
            // Generate objective questions from the chunk text
            $questions = $this->metaAI->generateObjectiveQuestionsFromText($chunk);
        } else if ($format === 'theory') {
            // Generate theory questions from the chunk text
            $questions = $this->metaAI->generateTheoryQuestionsFromText($chunk);
        }
        $record = FileChunkQuestion::create([
            'file_id' => $model->id,
            'file_type' => get_class($model),
            'start_position' => $start,
            'stop_position' => $stop,
            'questions' => $questions,
            'format' => $format,
        ]);
        return $record;
    }

    /**
     * Reads the next chunk, checks if questions already exist, and generates them if not.
     * @param Model $model The file model (PDF, PPTX, etc.)
     * @param string $format 'objective' or 'theory'
     * @param int|null $startPosition Optional start position to override the model's position
     * @param int|null $chunkSize Optional chunk size to override the default
     * @param bool $generateQuestions Whether to generate questions for the chunk instance created
     * @return FileChunkQuestion|null
     */
    public function getOrGenerateQuestionsForNextChunk(Model $model, string $format = 'objective', $startPosition = null, ?int $chunkSize = null, bool $generateQuestions = true)
    {
        $start = $model->position ?? 0;

        //Get the next chunk of text from the file
        $chunk = $this->chunkReader->readChunk($model, $chunkSize); // Pass chunk size
        $format = strtolower($format);

        if ($chunk === null) {
            //reset the position of the model to 0
            $model->position = 0;
            $model->save();

            return null; // End of file
        }
        $stop = $start + strlen($chunk);

        // Check if any chunk already exists that fully contains the requested range
        $existing = FileChunkQuestion::where([
            ['file_id', '=', $model->id],
            ['file_type', '=', get_class($model)],
            ['file_hash', '=', $model->hash],
            ['format', '=', $format],
        ])
        ->where('start_position', '<=', $start)
        ->where('stop_position', '>=', $stop)
        ->first();

        // If it exists, return the existing record of the chunk
        if ($existing) {
            if ($generateQuestions) {
                $hasObjective = $existing->objectiveQuestions()->exists();
                $hasTheory = $existing->theoryQuestions()->exists();
                if ($hasObjective || $hasTheory) {
                    return $existing;
                }

                if ($format === 'objective') {
                    $questions = $this->metaAI->generateObjectiveQuestionsFromText($chunk);
                } else {
                    $questions = $this->metaAI->generateTheoryQuestionsFromText($chunk);
                }

                if ($format === 'objective') {
                    foreach ($questions as $q) {
                        ObjectiveQuestion::create([
                            'file_chunk_question_id' => $existing->id,
                            'question' => $q['question'],
                            'answer' => $q['answer'],
                            'options' => $q['options'],
                        ]);
                    }
                } else {
                    foreach ($questions as $q) {
                        TheoryQuestion::create([
                            'file_chunk_question_id' => $existing->id,
                            'question' => $q['question'],
                            'answer' => $q['answer'],
                        ]);
                    }
                }
            }
            return $existing;
        }

        if (!$generateQuestions) {
            $record = FileChunkQuestion::create([
                'user_id' => request()->user()->id,
                'file_id' => $model->id,
                'file_type' => get_class($model),
                'file_hash' => $model->hash,
                'start_position' => $start,
                'stop_position' => $stop,
                'format' => $format,
            ]);
            return $record;
        }

        if ($format === 'objective') {
            $questions = $this->metaAI->generateObjectiveQuestionsFromText($chunk);
        } else {
            $questions = $this->metaAI->generateTheoryQuestionsFromText($chunk);
        }

      

        $record = FileChunkQuestion::create([
            'user_id' => request()->user()->id,
            'file_id' => $model->id,
            'file_type' => get_class($model),
            'file_hash' => $model->hash,
            'start_position' => $start,
            'stop_position' => $stop,
            'format' => $format,
        ]);

        if (!$record->id) {
            return "</>";
        }

        if ($format === 'objective') {
            foreach ($questions as $q) {
                ObjectiveQuestion::create([
                    'file_chunk_question_id' => $record->id,
                    'question' => $q['question'],
                    'answer' => $q['answer'],
                    'options' => $q['options'],
                ]);
            }
        } else {
            foreach ($questions as $q) {
               TheoryQuestion::create([
                    'file_chunk_question_id' => $record->id,
                    'question' => $q['question'],
                    'answer' => $q['answer'],
                ]);
            }
        }
        return $record;
    }
}
