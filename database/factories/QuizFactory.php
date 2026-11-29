<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Quiz>
 */
class QuizFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => \App\Models\User::factory(),
            'chunk_ids' => [],
            'passcode' => null,
            'link_id' => Str::uuid()->toString(),
            'title' => fake()->sentence(3),
            'description' => fake()->optional()->sentence(),
            'question_format' => 'objective',
            'time_limit' => fake()->optional()->numberBetween(10, 120),
            'start_time' => null,
            'end_time' => null,
            'points_per_question' => 1,
            'negative_marking' => false,
            'negative_points_per_question' => 0,
        ];
    }
}
