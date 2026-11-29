<?php

namespace App\Services;

use App\Models\QuizAttempt;
use App\Models\Quiz;
use App\Models\QuizResponse;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;
use App\Interfaces\AIServiceInterface;
use Illuminate\Support\Facades\Log;

class GradingService
{
    protected $aiService;

    public function __construct(AIServiceInterface $aiService)
    {
        $this->aiService = $aiService;
    }

    public function gradeQuizAttempt(QuizAttempt $attempt): void
    {
        $quiz = $attempt->quiz;
        $responses = QuizResponse::where('quiz_attempt_id', $attempt->id)->get();

        $objectiveScore = 0;
        $theoryScore = 0;

        foreach ($responses as $response) {
            if ($response->question_type === 'objective') {
                $this->gradeObjective($response, $quiz);
                //refetch response to get the updated score after grading
                $response->refresh();
                $objectiveScore += $response->score;
            } else {
                $this->gradeTheory($response, $quiz);
                //refetch response to get the updated score after grading
                $response->refresh();
                $theoryScore += $response->score;
            }
        }

        $attempt->update([
            'objective_score' => $objectiveScore,
            'theory_score' => $theoryScore,
            'total_score' => $objectiveScore + $theoryScore,
        ]);
    }

    protected function gradeObjective(QuizResponse $response, $quiz): void
    {
        try {
            $option_text = $response->user_answer['option_text'] ?? null;
            $points = $quiz->points_per_question ?? 1;
            $negativePoints = $quiz->negative_marking ? ($quiz->negative_points_per_question ?? 0) : 0;

            if (!$option_text) {
                $response->update([
                    'is_correct' => false,
                    'score' => -$negativePoints,
                    'graded_at' => now(),
                    'grading_notes' => 'No answer provided',
                ]);
                return;
            }

            // load the question for that particular response(objective question)
            $question = ObjectiveQuestion::find($response->question_id);

            if (!$question) { 
                $response->update([
                    'is_correct' => false,
                    'score' => 0,
                    'graded_at' => now(),
                    'grading_notes' => 'Question not found',
                ]);
                return;
            }

            //get the correct answer for the loaded Objective Question.
            $correctOption = $question->answer;
            
            if(strtolower($option_text) === strtolower($correctOption)) {
                $response->update([
                    'is_correct' => true,
                    'score' => (float)$points,
                    'graded_at' => now(),
                    'grading_notes' => 'Correct answer',
                ]);
            } else {
                $response->update([
                    'is_correct' => false,
                    'score' => -(float)$negativePoints,
                    'graded_at' => now(),
                    'grading_notes' => 'Incorrect answer',
                ]);
            }
        }
        catch (\Exception $e) {
            Log::error('Error grading objective question', [
                'response_id' => $response->id,
                'error' => $e->getMessage(),
            ]);
            $response->update([
                'is_correct' => false,
                'score' => 0,
                'graded_at' => now(),
                'grading_notes' => 'Error during grading',
            ]);
        }
    }

    protected function gradeTheory(QuizResponse $response, $quiz): void
    {
        try {
            $answerText = $response->user_answer['answer_text'] ?? null;
            $question = TheoryQuestion::find($response->question_id);
            $points = $quiz->points_per_question ?? 1;
            $negativePoints = $quiz->negative_marking ? ($quiz->negative_points_per_question ?? 0) : 0;

            if (!$question || empty($answerText)) {
                $response->update([
                    'is_correct' => false,
                    'score' => -$negativePoints,
                    'graded_at' => now(),
                    'grading_notes' => 'No answer provided or question not found',
                ]);
                return;
            }

            $prompt = "You are a strict but fair teacher grading a theory question.
Question: \"{$question->question}\"
Official Correct Answer: \"{$question->answer}\"
Student's Answer: \"{$answerText}\"

Evaluate if the student's answer correctly captures the core meaning of the official answer. 
Respond ONLY with a valid JSON object in this exact format:
{\"is_correct\": true, \"explanation\": \"A short 1-sentence reason why it is correct or incorrect.\"}";

            $aiResponse = $this->aiService->prompt($prompt);
            
            // Clean AI response if it contains markdown markers
            $cleanJson = preg_replace('/^```json\s*|\s*```$/', '', trim($aiResponse));
            $result = json_decode($cleanJson, true);

            if (json_last_error() !== JSON_ERROR_NONE) {
                throw new \Exception("Failed to parse AI response as JSON: " . $aiResponse);
            }

            $isCorrect = $result['is_correct'] ?? false;

            $response->update([
                'is_correct' => $isCorrect,
                'score' => $isCorrect ? (float)$points : -(float)$negativePoints,
                'graded_at' => now(),
                'grading_notes' => $result['explanation'] ?? 'Graded by AI',
            ]);

        } catch (\Exception $e) {
            Log::error('Error grading theory question', [
                'response_id' => $response->id,
                'error' => $e->getMessage(),
            ]);
            $response->update([
                'is_correct' => false,
                'score' => 0,
                'graded_at' => now(),
                'grading_notes' => 'Error during AI grading',
            ]);
        }
    }
}
