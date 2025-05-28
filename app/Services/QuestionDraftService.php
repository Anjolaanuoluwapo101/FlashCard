<?php

namespace App\Services;

use App\Models\QuestionDraft;
use Illuminate\Support\Facades\Auth;

class QuestionDraftService
{
    /**
     * Save or update a draft for a user and chunk.
     *
     * @param int $fileChunkQuestionId
     * @param array $objectiveAnswers
     * @param array $theoryAnswers
     * @param int|null $userId
     * @return QuestionDraft
     */
    public function saveDraft(int $fileChunkQuestionId, array $objectiveAnswers = [], array $theoryAnswers = [], ?int $userId = null): QuestionDraft
    {
        $userId = $userId ?? Auth::id();
        $draft = QuestionDraft::updateOrCreate(
            [
                'file_chunk_question_id' => $fileChunkQuestionId,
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
     * Load a draft for a user and chunk.
     *
     * @param int $fileChunkQuestionId
     * @param int|null $userId
     * @return QuestionDraft|null
     */
    public function loadDraft(int $fileChunkQuestionId, ?int $userId = null): ?QuestionDraft
    {
        $userId = $userId ?? Auth::id();
        return QuestionDraft::where('file_chunk_question_id', $fileChunkQuestionId)
            ->where('user_id', $userId)
            ->first();
    }
}
