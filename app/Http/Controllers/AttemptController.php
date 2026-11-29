<?php

namespace App\Http\Controllers;

use App\Models\QuizAttempt;
use App\Models\QuizResponse;
use App\Services\MasteryProgressService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class AttemptController extends Controller
{
    public function __construct(
        protected MasteryProgressService $masteryService
    ) {
    }

    /**
     * List all quiz attempts for the authenticated user.
     * Returns Inertia page for the frontend, JSON for API consumers.
     * Includes mastery progress data per module.
     */
    public function index(Request $request)
    {
        $attempts = QuizAttempt::with('quiz')
            ->where('user_id', Auth::id())
            ->orderBy('created_at', 'desc')
            ->paginate(10);

        $moduleProgress = $this->masteryService->getModuleProgress(Auth::id());

        if ($request->wantsJson()) {
            return response()->json([
                'initialAttempts' => $attempts,
                'moduleProgress' => $moduleProgress,
            ]);
        }

        return Inertia::render('attempts/index', [
            'initialAttempts' => $attempts,
            'moduleProgress' => $moduleProgress,
        ]);
    }

    /**
     * Show detailed results of a specific quiz attempt.
     * Returns Inertia page for the frontend, JSON for API consumers.
     * Uses eager loading to avoid N+1 queries on questions.
     */
    public function show(Request $request, $id)
    {
        $attempt = QuizAttempt::with('quiz')
            ->where('user_id', Auth::id())
            ->findOrFail($id);

        // Eager load all responses with their questions to avoid N+1 queries
        $responses = QuizResponse::where('quiz_attempt_id', $attempt->id)
            ->with('question')
            ->get();

        $detailedResponses = $responses->map(function ($response) {
            $question = $response->question;

            return [
                'id' => $response->id,
                'question_type' => $response->question_type,
                'score' => $response->score,
                'is_correct' => $response->is_correct,
                'grading_notes' => $response->grading_notes,
                'question_text' => $question ? $question->question : 'Question deleted',
                'options' => ($response->question_type === 'objective' && $question) ? $question->options : null,
                'user_answer' => $response->user_answer,
                'correct_answer' => $question ? $question->answer : null,
            ];
        });

        if ($request->wantsJson()) {
            return response()->json([
                'attempt' => $attempt,
                'responses' => $detailedResponses,
            ]);
        }

        return Inertia::render('attempts/show', [
            'attempt' => $attempt,
            'responses' => $detailedResponses,
        ]);
    }
}