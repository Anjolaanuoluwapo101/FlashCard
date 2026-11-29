<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\QuestionComplexity>
 */
class QuestionComplexityFactory extends Factory
{
    public function definition(): array
    {
        return [
            'question_id' => 1,
            'question_type' => 'objective',
            'complexity' => 2,
        ];
    }
}
