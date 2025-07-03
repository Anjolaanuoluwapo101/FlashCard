<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use App\Models\UserAiModelSetting;

class UserAiModelSettingController extends Controller
{
    public function update(Request $request)
    {
        $request->validate([
            'ai_model_id' => 'required|exists:ai_models,id',
            'params' => 'required',
        ]);
        $user = $request->user();
        $params = $request->params;

        UserAiModelSetting::updateOrCreate(
            [
                'user_id' => $user->id,
                'ai_model_id' => $request->ai_model_id,
            ],
            [
                'params' => $params,
            ]
        );
        return back()->with('success', 'AI model settings updated.');
    }
}
