<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\ModuleFile>
 */
class ModuleFileFactory extends Factory
{
    public function definition(): array
    {
        return [
            'module_id' => \App\Models\Module::factory(),
            'file_type' => 'pdf',
            'file_id' => \App\Models\PDF::factory(),
        ];
    }
}
