<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\QuizResponse>
 */
class QuizResponseFactory extends Factory
{
    public function definition(): array
    {
        return [
            'quiz_attempt_id' => \App\Models\QuizAttempt::factory(),
            'question_id' => 1,
            'question_type' => 'objective',
            'user_answer' => ['option_text' => 'test answer'],
            'score' => 10.00,
            'is_correct' => true,
            'graded_at' => now(),
        ];
    }
}
