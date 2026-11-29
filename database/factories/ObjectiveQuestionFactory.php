<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\ObjectiveQuestion>
 */
class ObjectiveQuestionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'file_chunk_question_id' => \App\Models\FileChunkQuestion::factory(),
            'question' => fake()->sentence(),
            'answer' => fake()->word(),
            'options' => ['Option A', 'Option B', 'Option C', 'Option D'],
        ];
    }
}
