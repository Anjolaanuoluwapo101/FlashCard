<?php

namespace App\Http\Controllers;

use App\Models\AiModel;
use App\Models\UserAiModelSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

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
        if (!$model->provider()) {
            return response()->json(['message' => 'This model is not available yet.'], 422);
        }

        $params = $request->input('params');
        if (is_string($params)) {
            $params = json_decode($params, true);
        }
        if (!is_array($params)) {
            return response()->json(['message' => 'params must be an object.'], 422);
        }

        $existing = UserAiModelSetting::where('user_id', $request->user()->id)
            ->where('ai_model_id', $model->id)
            ->first();

        // Only keys the model declares are stored, so arbitrary data can't be saved against an account.
        $clean = [];
        $apiKey = null;
        foreach ($model->paramKeys() as $key) {
            $value = $params[$key] ?? '';
            if (!is_scalar($value) || mb_strlen((string) $value) > self::MAX_PARAM_LENGTH) {
                return response()->json(['message' => "Invalid value for {$key}."], 422);
            }
            $value = trim((string) $value);

            if ($key === AiModel::SECRET_PARAM) {
                // A blank key field means "keep the one already saved".
                $apiKey = $value !== '' ? $value : $existing?->api_key;
                continue;
            }
            $clean[$key] = $value;
        }

        if (in_array(AiModel::SECRET_PARAM, $model->paramKeys(), true) && !$apiKey) {
            return response()->json(['message' => 'An API key is required.'], 422);
        }

        DB::transaction(function () use ($request, $model, $clean, $apiKey) {
            // Saving a model's settings makes it the one in use.
            UserAiModelSetting::where('user_id', $request->user()->id)->update(['is_active' => false]);
            UserAiModelSetting::updateOrCreate(
                ['user_id' => $request->user()->id, 'ai_model_id' => $model->id],
                ['params' => $clean, 'api_key' => $apiKey, 'is_active' => true]
            );
        });

        return response()->json(['message' => 'AI model settings updated.']);
    }

    public function destroy(Request $request, AiModel $aiModel): JsonResponse
    {
        UserAiModelSetting::where('user_id', $request->user()->id)
            ->where('ai_model_id', $aiModel->id)
            ->delete();

        return response()->json(['message' => 'AI model settings removed.']);
    }
}
