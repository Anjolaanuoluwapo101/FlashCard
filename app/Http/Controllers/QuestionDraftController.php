<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use App\Models\Quiz;
use App\Services\QuestionDraftService;
use App\Services\QuizAccessService;

class QuestionDraftController extends Controller
{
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
            'objectiveAnswers' => 'array',
            'theoryAnswers' => 'array',
        ]);
        if ($denied = $this->quizAccess->deny($request, Quiz::findOrFail($validated['quiz_id']))) {
            return $denied;
        }
        $draft = $this->draftService->saveDraft(
            $validated['quiz_id'],
            $validated['objectiveAnswers'] ?? [],
            $validated['theoryAnswers'] ?? [],
            $user->id
        );
        return response()->json(['success' => true, 'draft_id' => $draft->id]);
    }

    // GET /draft/load?quiz_id=...
    public function load(Request $request)
    {
        $user = Auth::user();

        //quick validation to ensure the request has the required parameter
        if (!$request->has('quiz_id')) {
            return response()->json(['success' => false, 'message' => 'quiz_id is required'], 400);
        }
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
