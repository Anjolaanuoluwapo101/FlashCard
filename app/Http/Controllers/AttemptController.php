<?php

namespace App\Http\Controllers;

use App\Models\QuizAttempt;
use App\Models\QuizResponse;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class AttemptController extends Controller
{
    /**
     * List all quiz attempts for the authenticated user.
     */
    public function index(Request $request)
    {
        $attempts = QuizAttempt::with('quiz')
            ->where('user_id', Auth::id())
            ->orderBy('created_at', 'desc')
            ->paginate(10);

        return Inertia::render('attempts/index', [
            'initialAttempts' => $attempts
        ]);
    }

    /**
     * Show detailed results of a specific quiz attempt.
     */
    public function show($id)
    {
        $attempt = QuizAttempt::with('quiz')
            ->where('user_id', Auth::id())
            ->findOrFail($id);

        $responses = QuizResponse::where('quiz_attempt_id', $attempt->id)->get();

        $detailedResponses = $responses->map(function ($response) {
            $question = null;
            if ($response->question_type === 'objective') {
                $question = ObjectiveQuestion::find($response->question_id);
            } else {
                $question = TheoryQuestion::find($response->question_id);
            }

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

        return Inertia::render('attempts/show', [
            'attempt' => $attempt,
            'responses' => $detailedResponses
        ]);
    }
}
