<?php

namespace App\Http\Controllers;

use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\QuestionDraft;
use App\Models\FileChunkQuestion;
use App\Models\DOC;
use App\Models\DOCX;
use App\Models\PDF;
use App\Models\PPT;
use App\Models\PPTX;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function getDashboardData(Request $request)
    {
        $user = $request->user();

        // Calculate statistics
        $quizzesCreated = Quiz::where('user_id', $user->id)->count();
        $quizzesAttempted = QuizAttempt::where('user_id', $user->id)->count();
        $quizzesCompleted = QuizAttempt::where('user_id', $user->id)
            ->where('status', 'submitted')
            ->count();

        // Count question drafts as "in progress"
        $inProgress = QuestionDraft::where('user_id', $user->id)
            ->whereHas('quiz', function($query) use ($user) {
                $query->where('user_id', $user->id);
            })
            ->count();

        // Count user files if the models exist
        $totalFiles = 0;
        $fileModels = [DOC::class, DOCX::class, PDF::class, PPT::class, PPTX::class];
        foreach ($fileModels as $model) {
            if (class_exists($model)) {
                $totalFiles += $model::where('user_id', $user->id)->count();
            }
        }

        // Get recent quizzes (last 5)
        $recentQuizzes = Quiz::where('user_id', $user->id)
            ->orderBy('created_at', 'desc')
            ->limit(5)
            ->get(['id', 'title', 'link_id', 'created_at', 'question_format', 'time_limit'])
            ->toArray();

        // Get recent quiz attempts (last 5)
        $recentAttempts = QuizAttempt::where('user_id', $user->id)
            ->with('quiz:id,title')
            // ORDER BY submitted_at DESC NULLS LAST so completed attempts rank above in-progress (null) ones.
            // Portable form: non-null (IS NULL = 0) sorts first, then by submitted_at DESC.
            ->orderByRaw('submitted_at IS NULL, submitted_at DESC')
            ->limit(5)
            ->get()
            ->map(function ($attempt) {
                return [
                    'id' => $attempt->id,
                    'quiz_title' => $attempt->quiz->title ?? 'Unknown Quiz',
                    'submitted_at' => $attempt->submitted_at,
                    'status' => $attempt->status ?? 'completed',
                ];
            })
            ->toArray();

        // Get recent files (last 5 from any file type)
        $recentFiles = [];
        foreach ($fileModels as $model) {
            if (class_exists($model)) {
            $files = $model::where('user_id', $user->id)
                ->orderBy('created_at', 'desc')
                ->limit(5)
                ->get(['id', 'original_name', 'created_at'])
                ->map(function ($file) use ($model) {
                    return [
                        'id' => $file->id,
                        'filename' => $file->original_name,
                        'created_at' => $file->created_at,
                        'file_type' => class_basename($model),
                    ];
                });
                $recentFiles = array_merge($recentFiles, $files->toArray());
            }
        }

        usort($recentFiles, function($a, $b) {
            return strtotime($b['created_at']) - strtotime($a['created_at']);
        });
        $recentFiles = array_slice($recentFiles, 0, 5);

        return response()->json([
            'stats' => [
                'quizzes_created' => $quizzesCreated,
                'quizzes_attempted' => $quizzesAttempted,
                'quizzes_completed' => $quizzesCompleted,
                'in_progress' => $inProgress,
                'total_files' => $totalFiles,
            ],
            'recent_quizzes' => $recentQuizzes,
            'recent_attempts' => $recentAttempts,
            'recent_files' => $recentFiles,
        ]);
    }
}
