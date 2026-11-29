<?php

namespace App\Services;

use App\Models\Module;
use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;
use App\Models\QuestionComplexity;

/**
 * Computes student mastery progress per module.
 *
 * Mastery is derived from the `question_complexities` table:
 * - complexity 3 = mastered
 * - complexity 1 = struggling
 *
 * IMPORTANT: `question_complexities.question_id` references the question row
 * (objective_questions.id / theory_questions.id), NOT the file_chunk_questions.id.
 */
class MasteryProgressService
{
    // Map short file type strings to Eloquent class names
    protected array $fileTypeMap = [
        'pdf'  => \App\Models\PDF::class,
        'pptx' => \App\Models\PPTX::class,
        'docx' => \App\Models\DOCX::class,
        'ppt'  => \App\Models\PPT::class,
        'doc'  => \App\Models\DOC::class,
    ];

    /**
     * Get mastery progress for every module belonging to a user.
     */
    public function getModuleProgress(int $userId): array
    {
        $modules = Module::where('user_id', $userId)
            ->with('moduleFiles')
            ->get();

        $progress = [];

        foreach ($modules as $module) {
            $progress[] = $this->buildModuleProgress($module);
        }

        // Strongest modules first
        usort($progress, fn ($a, $b) => $b['mastery_percent'] - $a['mastery_percent']);

        return $progress;
    }

    /**
     * Build the progress payload for a single module.
     */
    protected function buildModuleProgress(Module $module): array
    {
        $chunkIds = $this->getChunkIdsForModule($module);

        $totalQuestions = 0;
        $masteredQuestions = 0;
        $strugglingQuestions = 0;

        foreach ($chunkIds as $chunkId) {
            $objectiveIds = ObjectiveQuestion::where('file_chunk_question_id', $chunkId)->pluck('id');
            $theoryIds = TheoryQuestion::where('file_chunk_question_id', $chunkId)->pluck('id');

            $totalQuestions += $objectiveIds->count() + $theoryIds->count();

            $masteredQuestions += QuestionComplexity::whereIn('question_id', $objectiveIds)
                ->where('question_type', 'objective')
                ->where('complexity', 3)
                ->count();

            $masteredQuestions += QuestionComplexity::whereIn('question_id', $theoryIds)
                ->where('question_type', 'theory')
                ->where('complexity', 3)
                ->count();

            $strugglingQuestions += QuestionComplexity::whereIn('question_id', $objectiveIds)
                ->where('question_type', 'objective')
                ->where('complexity', 1)
                ->count();

            $strugglingQuestions += QuestionComplexity::whereIn('question_id', $theoryIds)
                ->where('question_type', 'theory')
                ->where('complexity', 1)
                ->count();
        }

        return [
            'module_id' => $module->id,
            'module_name' => $module->name,
            'file_count' => $module->moduleFiles->count(),
            'total_questions' => $totalQuestions,
            'mastered_questions' => $masteredQuestions,
            'struggling_questions' => $strugglingQuestions,
            'mastery_percent' => $totalQuestions > 0
                ? round(($masteredQuestions / $totalQuestions) * 100, 1)
                : 0,
        ];
    }

    /**
     * Get all FileChunkQuestion IDs for files belonging to a module.
     * Handles both short file type names ('pdf') and full class names ('App\Models\PDF').
     */
    public function getChunkIdsForModule(Module $module): array
    {
        $chunkIds = [];

        foreach ($module->moduleFiles as $mf) {
            $fileType = $mf->file_type;
            if (class_exists($fileType)) {
                $eloquentType = $fileType;
            } else {
                $eloquentType = $this->fileTypeMap[$fileType] ?? $fileType;
            }

            $chunks = FileChunkQuestion::where('file_id', $mf->file_id)
                ->where('file_type', $eloquentType)
                ->pluck('id');

            $chunkIds = array_merge($chunkIds, $chunks->toArray());
        }

        return array_unique($chunkIds);
    }

    /**
     * Get weak areas (complexity = 1 questions) per module, sorted by count.
     */
    public function getWeakAreas(int $userId, int $limit = 5): array
    {
        $modules = Module::where('user_id', $userId)
            ->with('moduleFiles')
            ->get();

        $weakAreas = [];

        foreach ($modules as $module) {
            $chunkIds = $this->getChunkIdsForModule($module);
            $weakCount = 0;
            $weakChunkSummary = null;

            foreach ($chunkIds as $chunkId) {
                $objectiveIds = ObjectiveQuestion::where('file_chunk_question_id', $chunkId)->pluck('id');
                $theoryIds = TheoryQuestion::where('file_chunk_question_id', $chunkId)->pluck('id');

                $weakCount += QuestionComplexity::whereIn('question_id', $objectiveIds)
                    ->where('question_type', 'objective')
                    ->where('complexity', 1)
                    ->count();

                $weakCount += QuestionComplexity::whereIn('question_id', $theoryIds)
                    ->where('question_type', 'theory')
                    ->where('complexity', 1)
                    ->count();

                if ($weakCount > 0 && !$weakChunkSummary) {
                    $chunk = FileChunkQuestion::find($chunkId);
                    $weakChunkSummary = $chunk?->summary;
                }
            }

            if ($weakCount > 0) {
                $weakAreas[] = [
                    'module_id' => $module->id,
                    'module_name' => $module->name,
                    'chunk_id' => null,
                    'summary' => $weakChunkSummary,
                    'weak_question_count' => $weakCount,
                ];
            }
        }

        usort($weakAreas, fn ($a, $b) => $b['weak_question_count'] - $a['weak_question_count']);

        return array_slice($weakAreas, 0, $limit);
    }
}