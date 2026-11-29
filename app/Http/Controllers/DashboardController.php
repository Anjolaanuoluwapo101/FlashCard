<?php

namespace App\Http\Controllers;

use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\QuestionDraft;
use App\Models\FileChunkQuestion;
use App\Models\Module;
use App\Models\ModuleFile;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;
use App\Models\QuestionComplexity;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    // Map short file type strings (from module_files) to Eloquent class names (used in file_chunk_questions)
    protected array $fileTypeMap = [
        'pdf'  => \App\Models\PDF::class,
        'pptx' => \App\Models\PPTX::class,
        'docx' => \App\Models\DOCX::class,
        'ppt'  => \App\Models\PPT::class,
        'doc'  => \App\Models\DOC::class,
    ];

    public function getDashboardData(Request $request)
    {
        $user = $request->user();

        // ---- Modules with progress % ----
        $modules = Module::where('user_id', $user->id)
            ->with('moduleFiles')
            ->latest()
            ->get()
            ->map(function ($module) use ($user) {
                // Get all chunk IDs for files in this module
                $chunkIds = $this->getChunkIdsForModule($module);

                $totalQuestions = 0;
                $masteredQuestions = 0;

                foreach ($chunkIds as $chunkId) {
                    $totalQuestions += ObjectiveQuestion::where('file_chunk_question_id', $chunkId)->count();
                    $totalQuestions += TheoryQuestion::where('file_chunk_question_id', $chunkId)->count();

                    $masteredQuestions += QuestionComplexity::where('question_id', $chunkId)
                        ->where('question_type', 'objective')
                        ->where('complexity', 3)
                        ->count();
                    $masteredQuestions += QuestionComplexity::where('question_id', $chunkId)
                        ->where('question_type', 'theory')
                        ->where('complexity', 3)
                        ->count();
                }

                $progress = $totalQuestions > 0
                    ? round(($masteredQuestions / $totalQuestions) * 100, 1)
                    : 0;

                return [
                    'id' => $module->id,
                    'name' => $module->name,
                    'description' => $module->description,
                    'file_count' => $module->moduleFiles->count(),
                    'progress_percent' => $progress,
                    'last_studied_at' => $module->updated_at,
                ];
            });

        // ---- In-progress draft (resumable quiz) ----
        $inProgressDraft = QuestionDraft::where('user_id', $user->id)
            ->whereHas('quiz', function ($query) use ($user) {
                $query->where('user_id', $user->id);
            })
            ->with('quiz')
            ->first();

        $inProgressDraftData = null;
        if ($inProgressDraft && $inProgressDraft->quiz) {
            $inProgressDraftData = [
                'quiz_id' => $inProgressDraft->quiz_id,
                'title' => $inProgressDraft->quiz->title,
                'link_id' => $inProgressDraft->quiz->link_id,
            ];
        }

        // ---- Recent attempts (last 5) ----
        $recentAttempts = QuizAttempt::where('user_id', $user->id)
            ->with('quiz:id,title')
            ->orderByRaw('submitted_at IS NULL, submitted_at DESC')
            ->limit(5)
            ->get()
            ->map(function ($attempt) {
                return [
                    'id' => $attempt->id,
                    'quiz_title' => $attempt->quiz->title ?? 'Unknown Quiz',
                    'submitted_at' => $attempt->submitted_at,
                    'status' => $attempt->status ?? 'completed',
                    'total_score' => $attempt->total_score,
                ];
            })
            ->toArray();

        // ---- Weak areas (questions with complexity 1) per module ----
        $weakAreas = $this->getWeakAreas($user);

        return response()->json([
            'modules' => $modules,
            'in_progress_draft' => $inProgressDraftData,
            'recent_attempts' => $recentAttempts,
            'weak_areas' => $weakAreas,
        ]);
    }

    /**
     * Get all FileChunkQuestion IDs for files belonging to a module.
     */
    protected function getChunkIdsForModule(Module $module): array
    {
        $chunkIds = [];

        foreach ($module->moduleFiles as $mf) {
            $eloquentType = $this->fileTypeMap[$mf->file_type] ?? $mf->file_type;

            $chunks = FileChunkQuestion::where('file_id', $mf->file_id)
                ->where('file_type', $eloquentType)
                ->pluck('id');

            $chunkIds = array_merge($chunkIds, $chunks->toArray());
        }

        return array_unique($chunkIds);
    }

    /**
     * Get weak areas (complexity = 1 questions) grouped by module.
     */
    protected function getWeakAreas($user): array
    {
        $modules = Module::where('user_id', $user->id)
            ->with('moduleFiles')
            ->get();

        $weakAreas = [];

        foreach ($modules as $module) {
            $chunkIds = $this->getChunkIdsForModule($module);

            $weakCount = 0;
            $weakChunkSummary = null;

            foreach ($chunkIds as $chunkId) {
                $weakCount += QuestionComplexity::where('question_id', $chunkId)
                    ->where('question_type', 'objective')
                    ->where('complexity', 1)
                    ->count();
                $weakCount += QuestionComplexity::where('question_id', $chunkId)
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

        return array_slice($weakAreas, 0, 5);
    }
}
