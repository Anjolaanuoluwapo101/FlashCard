<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\FileChunkQuestion>
 */
class FileChunkQuestionFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'file_id' => fake()->randomNumber(),
            'file_type' => \App\Models\PDF::class,
            'file_hash' => fake()->sha256(),
            'user_id' => \App\Models\User::factory(),
            'start_position' => 0,
            'stop_position' => 1000,
            'summary' => fake()->sentence(),
        ];
    }
}
