<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Services\QuestionDraftService;
use App\Services\QuizAccessService;

class QuestionDraftController extends Controller
{
    // A save this soon after a submit is a late autosave, not the start of a retake.
    private const LATE_AUTOSAVE_SECONDS = 60;
    private const MAX_DRAFT_ANSWERS = 500;
    private const MAX_THEORY_ANSWER_CHARS = 20000;

    protected $draftService;

    protected $quizAccess;

    public function __construct(QuestionDraftService $draftService, QuizAccessService $quizAccess)
    {
        $this->draftService = $draftService;
        $this->quizAccess = $quizAccess;
    }

    // POST /draft/save
    public function save(Request $request)
    {
        $user = Auth::user();
        
        $validated = $request->validate([
            'quiz_id' => 'required|integer|exists:quizzes,id',
            'objectiveAnswers' => 'array|max:' . self::MAX_DRAFT_ANSWERS,
            'theoryAnswers' => 'array|max:' . self::MAX_DRAFT_ANSWERS,
            'theoryAnswers.*' => 'nullable|string|max:' . self::MAX_THEORY_ANSWER_CHARS,
        ]);
        $quiz = Quiz::findOrFail($validated['quiz_id']);
        if ($denied = $this->quizAccess->deny($request, $quiz)) {
            return $denied;
        }

        if (!$this->draftService->loadDraft($quiz->id, $user->id)) {
            // A draft's creation time is the timer start, so a timed quiz must be started by loading its questions.
            if ($quiz->time_limit) {
                return response()->json(['success' => false, 'message' => 'Quiz has not been started.'], 409);
            }
            // A save after submit would resurrect the draft and show "Resume" for a finished quiz.
            if ($this->isLateAutosave($quiz, $user->id)) {
                return response()->json(['success' => true, 'ignored' => true]);
            }
        }

        $draft = $this->draftService->saveDraft(
            $validated['quiz_id'],
            $validated['objectiveAnswers'] ?? [],
            $validated['theoryAnswers'] ?? [],
            $user->id
        );
        return response()->json(['success' => true, 'draft_id' => $draft->id]);
    }

    private function isLateAutosave(Quiz $quiz, int $userId): bool
    {
        $last = QuizAttempt::where('user_id', $userId)
            ->where('quiz_id', $quiz->id)
            ->where('status', 'submitted')
            ->latest('submitted_at')
            ->first();
        if (!$last) {
            return false;
        }

        return !$quiz->allow_retake || $last->submitted_at->gt(now()->subSeconds(self::LATE_AUTOSAVE_SECONDS));
    }

    // GET /draft/load?quiz_id=...
    public function load(Request $request)
    {
        $user = Auth::user();

        $request->validate([
            'quiz_id' => 'required|integer|exists:quizzes,id',
        ]);
        
        if ($denied = $this->quizAccess->deny($request, Quiz::findOrFail($request->quiz_id))) {
            return $denied;
        }

        // Load the draft for the user and file chunk question
        $draft = $this->draftService->loadDraft($request->quiz_id, $user->id);
        if ($draft) {
            return response()->json([
                'success' => true,
                'objectiveAnswers' => $draft->objective_answers,
                'theoryAnswers' => $draft->theory_answers,
            ]);
        } else {
            return response()->json([
                'success' => false,
                'objectiveAnswers' => null,
                'theoryAnswers' => null,
            ]);
        }
    }
}
