<?php

namespace App\Services;

use App\Models\Module;
use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;
use App\Models\QuestionComplexity;
use App\Models\QuizAttempt;

/**
 * Computes student mastery progress per module.
 *
 * Mastery is derived from the `question_complexities` table:
 * - complexity 3 = mastered
 * - complexity 1 = struggling
 *
 * IMPORTANT: `question_complexities.question_id` references the question row
 * (objective_questions.id / theory_questions.id), NOT the file_chunk_questions.id.
 *
 * IMPORTANT: question IDs are only unique WITHIN their own table, so an
 * objective_question and a theory_question can share the same id. Every
 * question lookup must therefore be scoped by (question_id, question_type).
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

        $complexityMap = $this->getComplexityMapForUser($userId);

        $progress = [];
        foreach ($modules as $module) {
            $progress[] = $this->buildModuleProgress($module, $complexityMap);
        }

        // Strongest modules first
        usort($progress, fn ($a, $b) => $b['mastery_percent'] - $a['mastery_percent']);

        return $progress;
    }

    /**
     * Build the progress payload for a single module.
     */
    protected function buildModuleProgress(Module $module, array $complexityMap): array
    {
        $counts = $this->tallyChunkQuestions($this->getChunkIdsForModule($module), $complexityMap);

        return [
            'module_id' => $module->id,
            'module_name' => $module->name,
            'file_count' => $module->moduleFiles->count(),
            'total_questions' => $counts['total'],
            'mastered_questions' => $counts['mastered'],
            'struggling_questions' => $counts['struggling'],
            'mastery_percent' => $counts['total'] > 0
                ? round(($counts['mastered'] / $counts['total']) * 100, 1)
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
     * Every FileChunkQuestion ID across all of the user's modules.
     */
    public function getAllChunkIdsForUser(int $userId): array
    {
        $modules = Module::where('user_id', $userId)->with('moduleFiles')->get();

        $chunkIds = [];
        foreach ($modules as $module) {
            $chunkIds = array_merge($chunkIds, $this->getChunkIdsForModule($module));
        }

        return array_unique($chunkIds);
    }

    /**
     * All question IDs the user owns, split by question type.
     * IDs are NOT de-duplicated across types because they are separate tables.
     */
    protected function getUserQuestionsByType(int $userId): array
    {
        $chunkIds = $this->getAllChunkIdsForUser($userId);

        if (empty($chunkIds)) {
            return ['objective' => [], 'theory' => []];
        }

        return [
            'objective' => ObjectiveQuestion::whereIn('file_chunk_question_id', $chunkIds)->pluck('id')->toArray(),
            'theory' => TheoryQuestion::whereIn('file_chunk_question_id', $chunkIds)->pluck('id')->toArray(),
        ];
    }

    /**
     * Build a "type:id" => complexity map for every question the user owns.
     * One query per question type instead of one per chunk.
     */
    protected function getComplexityMapForUser(int $userId): array
    {
        $byType = $this->getUserQuestionsByType($userId);
        $map = [];

        foreach ($byType as $type => $ids) {
            if (empty($ids)) {
                continue;
            }

            $rows = QuestionComplexity::where('user_id', $userId)
                ->whereIn('question_id', $ids)
                ->where('question_type', $type)
                ->get(['question_id', 'complexity', 'question_type']);

            foreach ($rows as $row) {
                $map[$this->questionKey($type, $row->question_id)] = (int) $row->complexity;
            }
        }

        return $map;
    }

    /**
     * Composite key so objective and theory questions never collide.
     */
    protected function questionKey(string $type, int $questionId): string
    {
        return $type . ':' . $questionId;
    }

    /**
     * Tally total / mastered / struggling questions across the given chunks.
     */
    protected function tallyChunkQuestions(array $chunkIds, array $complexityMap): array
    {
        $total = 0;
        $mastered = 0;
        $struggling = 0;

        foreach ($chunkIds as $chunkId) {
            foreach (['objective', 'theory'] as $type) {
                $model = $type === 'objective' ? ObjectiveQuestion::class : TheoryQuestion::class;
                $ids = $model::where('file_chunk_question_id', $chunkId)->pluck('id');

                foreach ($ids as $id) {
                    $total++;
                    $level = $complexityMap[$this->questionKey($type, $id)] ?? null;
                    if ($level === 3) {
                        $mastered++;
                    } elseif ($level === 1) {
                        $struggling++;
                    }
                }
            }
        }

        return ['total' => $total, 'mastered' => $mastered, 'struggling' => $struggling];
    }

    /**
     * Get weak areas (complexity = 1 questions) per module, sorted by count.
     */
    public function getWeakAreas(int $userId, int $limit = 5): array
    {
        $modules = Module::where('user_id', $userId)
            ->with('moduleFiles')
            ->get();

        $complexityMap = $this->getComplexityMapForUser($userId);

        $weakAreas = [];

        foreach ($modules as $module) {
            $counts = $this->tallyChunkQuestions($this->getChunkIdsForModule($module), $complexityMap);

            if ($counts['struggling'] > 0) {
                $weakAreas[] = [
                    'module_id' => $module->id,
                    'module_name' => $module->name,
                    'chunk_id' => null,
                    'summary' => null,
                    'weak_question_count' => $counts['struggling'],
                ];
            }
        }

        usort($weakAreas, fn ($a, $b) => $b['weak_question_count'] - $a['weak_question_count']);

        return array_slice($weakAreas, 0, $limit);
    }

    /**
     * Weak-area heatmap: one row per chunk across all modules.
     * Rows are sorted by struggling count (worst first).
     */
    public function getWeakAreaHeatmap(int $userId, int $limit = 50): array
    {
        $modules = Module::where('user_id', $userId)->with('moduleFiles')->get();
        $complexityMap = $this->getComplexityMapForUser($userId);

        $rows = [];

        foreach ($modules as $module) {
            foreach ($this->getChunkIdsForModule($module) as $chunkId) {
                $chunk = FileChunkQuestion::find($chunkId);
                if (!$chunk) {
                    continue;
                }

                $counts = $this->tallyChunkQuestions([$chunkId], $complexityMap);
                if ($counts['total'] === 0) {
                    continue;
                }

                $rows[] = [
                    'module_id' => $module->id,
                    'module_name' => $module->name,
                    'chunk_id' => $chunkId,
                    'summary' => $chunk->summary,
                    'total_questions' => $counts['total'],
                    'mastered_questions' => $counts['mastered'],
                    'struggling_questions' => $counts['struggling'],
                    'mastery_percent' => round(($counts['mastered'] / $counts['total']) * 100, 1),
                    'heat' => $this->heatLevel($counts['struggling'], $counts['total']),
                ];
            }
        }

        usort($rows, fn ($a, $b) => $b['struggling_questions'] - $a['struggling_questions']);

        return array_slice($rows, 0, $limit);
    }

    /**
     * Map a struggling ratio to a heat label used for color coding.
     */
    protected function heatLevel(int $struggling, int $total): string
    {
        if ($struggling === 0) {
            return 'strong';
        }

        $ratio = $struggling / max($total, 1);

        return match (true) {
            $ratio >= 0.5 => 'critical',
            $ratio >= 0.25 => 'weak',
            default => 'fair',
        };
    }

    /**
     * Mastery trend over time: cumulative mastered questions per day,
     * plus the average quiz score recorded on each day.
     */
    public function getMasteryTrend(int $userId, int $days = 30): array
    {
        $byType = $this->getUserQuestionsByType($userId);

        $totalQuestions = count($byType['objective']) + count($byType['theory']);
        $totalMastered = 0;
        $masteredByDay = [];

        foreach ($byType as $type => $ids) {
            if (empty($ids)) {
                continue;
            }

            $rows = QuestionComplexity::where('user_id', $userId)
                ->whereIn('question_id', $ids)
                ->where('question_type', $type)
                ->where('complexity', 3)
                ->get();

            foreach ($rows as $row) {
                $totalMastered++;
                $day = $row->updated_at->format('Y-m-d');
                $masteredByDay[$day] = ($masteredByDay[$day] ?? 0) + 1;
            }
        }

        // Quiz scores per day
        $scoresByDay = QuizAttempt::where('user_id', $userId)
            ->where('status', 'submitted')
            ->whereNotNull('submitted_at')
            ->where('submitted_at', '>=', now()->subDays($days)->startOfDay())
            ->get()
            ->groupBy(fn ($attempt) => $attempt->submitted_at->format('Y-m-d'))
            ->map(fn ($rows) => round($rows->avg('total_score'), 1))
            ->toArray();

        // Build a continuous day series so the chart has no gaps
        $series = [];
        $running = 0;
        for ($i = $days - 1; $i >= 0; $i--) {
            $date = now()->subDays($i)->format('Y-m-d');
            $running += $masteredByDay[$date] ?? 0;
            $series[] = [
                'date' => $date,
                'mastered_cumulative' => $running,
                'avg_score' => $scoresByDay[$date] ?? null,
            ];
        }

        return [
            'series' => $series,
            'total_questions' => $totalQuestions,
            'total_mastered' => $totalMastered,
            'overall_percent' => $totalQuestions > 0
                ? round(($totalMastered / $totalQuestions) * 100, 1)
                : 0,
        ];
    }
}