<?php

namespace App\Services;

use App\Models\QuestionDraft;
use Illuminate\Support\Facades\Auth;

class QuestionDraftService
{
    /**
     * Save or update a draft for a user and quiz.
     *
     * @param int $quizId
     * @param array $objectiveAnswers
     * @param array $theoryAnswers
     * @param int|null $userId
     * @return QuestionDraft
     */
    public function saveDraft(int $quizId, array $objectiveAnswers = [], array $theoryAnswers = [], ?int $userId = null): QuestionDraft
    {
        $userId = $userId ?? Auth::id();
        $draft = QuestionDraft::updateOrCreate(
            [
                'quiz_id' => $quizId,
                'user_id' => $userId,
            ],
            [
                'objective_answers' => $objectiveAnswers,
                'theory_answers' => $theoryAnswers,
            ]
        );
        return $draft;
    }

    /**
     * Load a draft for a user and quiz.
     *
     * @param int $quizId
     * @param int|null $userId
     * @return QuestionDraft|null
     */
    public function loadDraft(int $quizId, ?int $userId = null): ?QuestionDraft
    {
        $userId = $userId ?? Auth::id();
        return QuestionDraft::where('quiz_id', $quizId)
            ->where('user_id', $userId)
            ->first();
    }
}
