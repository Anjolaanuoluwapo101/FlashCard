<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\PDF>
 */
class PDFFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => \App\Models\User::factory(),
            'unique_name' => Str::uuid()->toString() . '.pdf',
            'original_name' => fake()->word() . '.pdf',
            'mime_type' => 'application/pdf',
            'size' => fake()->randomElement([1024, 2048, 4096, 8192]),
            'hash' => Str::random(32),
            'stored_text_file_path' => 'processed_texts/' . Str::uuid()->toString() . '.txt',
            'stored_pdf_file_path' => 'originals/' . Str::uuid()->toString() . '.pdf',
            'position' => 0,
        ];
    }
}
