<?php

namespace App\Services;

use App\Models\Module;
use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;
use App\Models\QuestionComplexity;
use App\Models\QuizAttempt;
use Illuminate\Support\Facades\Cache;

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
 *
 * Every public report loads its data with a fixed number of queries (no
 * per-module / per-chunk lookups) and is cached briefly per user. Call
 * forgetUser() after anything that changes quiz attempts or complexities.
 */
class MasteryProgressService
{
    private const CACHE_TTL_SECONDS = 60;
    private const MASTERED_LEVEL = 3;
    private const STRUGGLING_LEVEL = 1;

    // Map short file type strings to Eloquent class names
    protected array $fileTypeMap = [
        'pdf'  => \App\Models\PDF::class,
        'pptx' => \App\Models\PPTX::class,
        'docx' => \App\Models\DOCX::class,
        'ppt'  => \App\Models\PPT::class,
        'doc'  => \App\Models\DOC::class,
    ];

    /**
     * Invalidate every cached report for a user. A version counter avoids having to know
     * every key (limits and day ranges vary) and works on any cache driver.
     */
    public function forgetUser(int $userId): void
    {
        // add + increment is atomic, so two concurrent bumps cannot both write the same next version.
        Cache::add($this->versionKey($userId), 0);
        Cache::increment($this->versionKey($userId));
    }

    /**
     * Get mastery progress for every module belonging to a user.
     */
    public function getModuleProgress(int $userId): array
    {
        return $this->remember($userId, 'modules', function () use ($userId) {
            $snapshot = $this->snapshot($userId);

            $progress = [];
            foreach ($snapshot['modules'] as $module) {
                $counts = $this->tally($module['chunk_ids'], $snapshot);
                $progress[] = [
                    'module_id' => $module['id'],
                    'module_name' => $module['name'],
                    'file_count' => $module['file_count'],
                    'total_questions' => $counts['total'],
                    'mastered_questions' => $counts['mastered'],
                    'struggling_questions' => $counts['struggling'],
                    'mastery_percent' => $counts['total'] > 0
                        ? round(($counts['mastered'] / $counts['total']) * 100, 1)
                        : 0,
                ];
            }

            // Strongest modules first
            usort($progress, fn ($a, $b) => $b['mastery_percent'] <=> $a['mastery_percent']);

            return $progress;
        });
    }

    /**
     * Get all FileChunkQuestion IDs for files belonging to a module.
     * Handles both short file type names ('pdf') and full class names ('App\Models\PDF').
     */
    public function getChunkIdsForModule(Module $module): array
    {
        $module->loadMissing('moduleFiles');

        return array_values(array_unique($this->chunksByFile($module->moduleFiles->all())['all']));
    }

    /**
     * Get weak areas (complexity = 1 questions) per module, sorted by count.
     */
    public function getWeakAreas(int $userId, int $limit = 5): array
    {
        return $this->remember($userId, "weak:{$limit}", function () use ($userId, $limit) {
            $snapshot = $this->snapshot($userId);
            $weakAreas = [];

            foreach ($snapshot['modules'] as $module) {
                $counts = $this->tally($module['chunk_ids'], $snapshot);

                if ($counts['struggling'] > 0) {
                    $weakAreas[] = [
                        'module_id' => $module['id'],
                        'module_name' => $module['name'],
                        'chunk_id' => null,
                        'summary' => null,
                        'weak_question_count' => $counts['struggling'],
                    ];
                }
            }

            usort($weakAreas, fn ($a, $b) => $b['weak_question_count'] <=> $a['weak_question_count']);

            return array_slice($weakAreas, 0, $limit);
        });
    }

    /**
     * Weak-area heatmap: one row per chunk across all modules.
     * Rows are sorted by struggling count (worst first).
     */
    public function getWeakAreaHeatmap(int $userId, int $limit = 50): array
    {
        return $this->remember($userId, "heatmap:{$limit}", function () use ($userId, $limit) {
            $snapshot = $this->snapshot($userId);
            $rows = [];

            foreach ($snapshot['modules'] as $module) {
                foreach ($module['chunk_ids'] as $chunkId) {
                    $counts = $this->tally([$chunkId], $snapshot);
                    if ($counts['total'] === 0) {
                        continue;
                    }

                    $rows[] = [
                        'module_id' => $module['id'],
                        'module_name' => $module['name'],
                        'chunk_id' => $chunkId,
                        'summary' => $snapshot['summaries'][$chunkId] ?? null,
                        'total_questions' => $counts['total'],
                        'mastered_questions' => $counts['mastered'],
                        'struggling_questions' => $counts['struggling'],
                        'mastery_percent' => round(($counts['mastered'] / $counts['total']) * 100, 1),
                        'heat' => $this->heatLevel($counts['struggling'], $counts['total']),
                    ];
                }
            }

            usort($rows, fn ($a, $b) => $b['struggling_questions'] <=> $a['struggling_questions']);

            return array_slice($rows, 0, $limit);
        });
    }

    /**
     * Mastery trend over time: cumulative mastered questions per day,
     * plus the average quiz score recorded on each day.
     */
    public function getMasteryTrend(int $userId, int $days = 30): array
    {
        return $this->remember($userId, "trend:{$days}", function () use ($userId, $days) {
            $snapshot = $this->snapshot($userId);

            $totalQuestions = count($snapshot['question_keys']);
            $totalMastered = 0;
            $masteredByDay = [];

            foreach ($snapshot['complexities'] as $key => $row) {
                if ($row['level'] !== self::MASTERED_LEVEL || !isset($snapshot['question_keys'][$key])) {
                    continue;
                }
                $totalMastered++;
                $masteredByDay[$row['day']] = ($masteredByDay[$row['day']] ?? 0) + 1;
            }

            $scoresByDay = QuizAttempt::where('user_id', $userId)
                ->where('status', 'submitted')
                ->whereNotNull('submitted_at')
                ->where('submitted_at', '>=', now()->subDays($days)->startOfDay())
                ->get(['submitted_at', 'total_score'])
                ->groupBy(fn ($attempt) => $attempt->submitted_at->format('Y-m-d'))
                ->map(fn ($rows) => round($rows->avg('total_score'), 1))
                ->toArray();

            // Build a continuous day series so the chart has no gaps
            $series = [];
            // Questions mastered before the window are the starting point, not zero.
            $windowStart = now()->subDays($days - 1)->format('Y-m-d');
            $running = array_sum(array_filter($masteredByDay, fn ($day) => $day < $windowStart, ARRAY_FILTER_USE_KEY));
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
        });
    }

    private function remember(int $userId, string $report, \Closure $build): array
    {
        $key = "mastery:{$userId}:v{$this->version($userId)}:{$report}";

        return Cache::remember($key, self::CACHE_TTL_SECONDS, $build);
    }

    private function versionKey(int $userId): string
    {
        return "mastery:{$userId}:version";
    }

    private function version(int $userId): int
    {
        return (int) Cache::get($this->versionKey($userId), 0);
    }

    /**
     * Load everything a report needs in a fixed number of queries:
     * modules + files, chunks, objective/theory question ids, and the user's complexities.
     */
    private function snapshot(int $userId): array
    {
        $modules = Module::where('user_id', $userId)->with('moduleFiles')->get();

        $moduleData = [];
        $allChunkIds = [];
        $summaries = [];

        $files = $modules->flatMap(fn ($m) => $m->moduleFiles)->all();
        $chunks = $this->chunksByFile($files);
        $summaries = $chunks['summaries'];

        foreach ($modules as $module) {
            $chunkIds = [];
            foreach ($module->moduleFiles as $file) {
                $chunkIds = array_merge($chunkIds, $chunks['by_file'][$this->fileKey($file)] ?? []);
            }
            $chunkIds = array_values(array_unique($chunkIds));
            $allChunkIds = array_merge($allChunkIds, $chunkIds);

            $moduleData[] = [
                'id' => $module->id,
                'name' => $module->name,
                'file_count' => $module->moduleFiles->count(),
                'chunk_ids' => $chunkIds,
            ];
        }

        $allChunkIds = array_values(array_unique($allChunkIds));

        // chunk id => list of "type:id" keys; question_keys is the de-duplicated owned set.
        $chunkQuestions = [];
        $questionKeys = [];
        if ($allChunkIds) {
            foreach (['objective' => ObjectiveQuestion::class, 'theory' => TheoryQuestion::class] as $type => $model) {
                foreach ($model::whereIn('file_chunk_question_id', $allChunkIds)->get(['id', 'file_chunk_question_id']) as $q) {
                    $key = $this->questionKey($type, $q->id);
                    $chunkQuestions[$q->file_chunk_question_id][] = $key;
                    $questionKeys[$key] = true;
                }
            }
        }

        $complexities = [];
        if ($questionKeys) {
            foreach (QuestionComplexity::where('user_id', $userId)->get(['question_id', 'question_type', 'complexity', 'updated_at']) as $row) {
                $complexities[$this->questionKey($row->question_type, $row->question_id)] = [
                    'level' => (int) $row->complexity,
                    'day' => $row->updated_at->format('Y-m-d'),
                ];
            }
        }

        return [
            'modules' => $moduleData,
            'summaries' => $summaries,
            'chunk_questions' => $chunkQuestions,
            'question_keys' => $questionKeys,
            'complexities' => $complexities,
        ];
    }

    /**
     * Resolve the chunk ids for a set of module files with one query per file type.
     *
     * @return array{by_file: array<string, int[]>, all: int[], summaries: array<int, ?string>}
     */
    private function chunksByFile(array $files): array
    {
        $idsByType = [];
        foreach ($files as $file) {
            $idsByType[$this->eloquentType($file->file_type)][] = $file->file_id;
        }

        $byFile = [];
        $all = [];
        $summaries = [];
        foreach ($idsByType as $type => $fileIds) {
            $rows = FileChunkQuestion::where('file_type', $type)
                ->whereIn('file_id', array_unique($fileIds))
                ->get(['id', 'file_id', 'file_type', 'summary']);

            foreach ($rows as $row) {
                $byFile[$type . '#' . $row->file_id][] = $row->id;
                $all[] = $row->id;
                $summaries[$row->id] = $row->summary;
            }
        }

        return ['by_file' => $byFile, 'all' => $all, 'summaries' => $summaries];
    }

    private function fileKey($file): string
    {
        return $this->eloquentType($file->file_type) . '#' . $file->file_id;
    }

    private function eloquentType(string $fileType): string
    {
        return class_exists($fileType) ? $fileType : ($this->fileTypeMap[$fileType] ?? $fileType);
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
    private function tally(array $chunkIds, array $snapshot): array
    {
        $total = 0;
        $mastered = 0;
        $struggling = 0;

        foreach ($chunkIds as $chunkId) {
            foreach ($snapshot['chunk_questions'][$chunkId] ?? [] as $key) {
                $total++;
                $level = $snapshot['complexities'][$key]['level'] ?? null;
                if ($level === self::MASTERED_LEVEL) {
                    $mastered++;
                } elseif ($level === self::STRUGGLING_LEVEL) {
                    $struggling++;
                }
            }
        }

        return ['total' => $total, 'mastered' => $mastered, 'struggling' => $struggling];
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
}
