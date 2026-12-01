<?php

namespace App\Http\Controllers;

use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\QuestionDraft;
use App\Models\Module;
use App\Services\MasteryProgressService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function __construct(
        protected MasteryProgressService $masteryService
    ) {
    }

    public function getDashboardData(Request $request)
    {
        $user = $request->user();

        // ---- Modules with progress % ----
        $masteryProgress = collect($this->masteryService->getModuleProgress($user->id))
            ->keyBy('module_id');

        $modules = Module::where('user_id', $user->id)
            ->with('moduleFiles')
            ->latest()
            ->get()
            ->map(function ($module) use ($masteryProgress) {
                $mastery = $masteryProgress->get($module->id);

                return [
                    'id' => $module->id,
                    'name' => $module->name,
                    'description' => $module->description,
                    'file_count' => $module->moduleFiles->count(),
                    'progress_percent' => $mastery['mastery_percent'] ?? 0,
                    'last_studied_at' => $module->updated_at,
                ];
            });

        // ---- In-progress draft (resumable quiz) ----
        $inProgressDraft = QuestionDraft::where('user_id', $user->id)
            ->whereHas('quiz', function ($query) use ($user) {
                $query->where('user_id', $user->id);
            })
            ->with('quiz')
            ->latest('updated_at')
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
        $weakAreas = $this->masteryService->getWeakAreas($user->id);

        return response()->json([
            'modules' => $modules,
            'in_progress_draft' => $inProgressDraftData,
            'recent_attempts' => $recentAttempts,
            'weak_areas' => $weakAreas,
        ]);
    }
}