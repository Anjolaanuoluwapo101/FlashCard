<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\AiModel;

class AiModelSeeder extends Seeder
{
    public function run(): void
    {
        AiModel::updateOrCreate(
            ['name' => 'Gemini Pro'],
            [
                'component_name' => 'GeminiAPI',
                'required_params' => json_encode(['api_key'])
            ]
        );
        AiModel::updateOrCreate(
            ['name' => 'OpenAI GPT-4'],
            [
                'component_name' => 'OpenAIApiComponent',
                'required_params' => json_encode(['api_key', 'org_id'])
            ]
        );
        AiModel::updateOrCreate(
            ['name' => 'Claude 3'],
            [
                'component_name' => 'ClaudeApiComponent',
                'required_params' => json_encode(['api_key'])
            ]
        );
    }
}
