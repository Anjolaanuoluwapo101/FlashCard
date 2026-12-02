<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\AiModel;
use App\Models\UserAiModelSetting;

class UserAiModelSettingSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::first(); // Or use a specific user
        $gemini = AiModel::where('name', 'Gemini Pro')->first();
        if ($user && $gemini) {
            UserAiModelSetting::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'ai_model_id' => $gemini->id,
                    'params' => [], 'api_key' => 'your-gemini-api-key-here', 'is_active' => true,
                ]
            );
        }
    }
}
