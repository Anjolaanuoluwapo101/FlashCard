<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\QuizAttempt>
 */
class QuizAttemptFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => \App\Models\User::factory(),
            'quiz_id' => \App\Models\Quiz::factory(),
            'status' => 'submitted',
            'submitted_at' => now(),
            'total_score' => fake()->numberBetween(0, 100),
            'objective_score' => fake()->numberBetween(0, 50),
            'theory_score' => fake()->numberBetween(0, 50),
            'grading_status' => 'completed',
            'graded_at' => now(),
        ];
    }
}
