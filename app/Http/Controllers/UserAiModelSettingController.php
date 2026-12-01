<?php

namespace App\Http\Controllers;

use App\Models\AiModel;
use App\Models\UserAiModelSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserAiModelSettingController extends Controller
{
    private const MAX_PARAM_LENGTH = 500;

    public function update(Request $request): JsonResponse
    {
        $request->validate([
            'ai_model_id' => 'required|exists:ai_models,id',
            'params' => 'required',
        ]);

        $model = AiModel::findOrFail($request->ai_model_id);
        $params = $request->input('params');
        if (is_string($params)) {
            $params = json_decode($params, true);
        }
        if (!is_array($params)) {
            return response()->json(['message' => 'params must be an object.'], 422);
        }

        // Only keys the model declares are stored, so arbitrary data can't be saved against an account.
        $clean = [];
        foreach ($model->required_params ?? [] as $key) {
            $value = $params[$key] ?? '';
            if (!is_scalar($value) || mb_strlen((string) $value) > self::MAX_PARAM_LENGTH) {
                return response()->json(['message' => "Invalid value for {$key}."], 422);
            }
            $clean[$key] = (string) $value;
        }

        UserAiModelSetting::updateOrCreate(
            ['user_id' => $request->user()->id, 'ai_model_id' => $model->id],
            ['params' => $clean]
        );

        return response()->json(['message' => 'AI model settings updated.']);
    }
}
