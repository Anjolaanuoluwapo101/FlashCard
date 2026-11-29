<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\QuestionDraft>
 */
class QuestionDraftFactory extends Factory
{
    public function definition(): array
    {
        return [
            'quiz_id' => \App\Models\Quiz::factory(),
            'user_id' => \App\Models\User::factory(),
            'objective_answers' => [],
            'theory_answers' => [],
        ];
    }
}
