<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\StudyBuddyAttempt>
 */
class StudyBuddyAttemptFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => \App\Models\User::factory(),
            'session_id' => \App\Models\StudyBuddySession::factory(),
            'quiz_id' => \App\Models\Quiz::factory(),
            'question_id' => 1,
            'answer' => fake()->sentence(),
            'is_correct' => fake()->boolean(),
            'similarity' => fake()->randomFloat(2, 0, 100),
            'mode' => 'objective',
        ];
    }
}
