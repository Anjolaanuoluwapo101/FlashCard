<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\StudyBuddySession>
 */
class StudyBuddySessionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => \App\Models\User::factory(),
            'quiz_id' => \App\Models\Quiz::factory(),
            'current_chunk_index' => 0,
            'current_mode' => 'objective',
            'progress' => [],
        ];
    }
}
