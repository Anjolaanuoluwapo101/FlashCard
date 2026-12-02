<?php

namespace App\Http\Controllers;

use App\Exceptions\AiProviderException;
use App\Models\UserAiModelSetting;
use App\Services\GeminiService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Lets Read Buddy talk to Gemini from the browser without the user's API key ever leaving the server.
 */
class GeminiProxyController extends Controller
{
    private const MAX_PROMPT_CHARS = 30000;
    private const MAX_IMAGES = 4;
    private const MAX_IMAGE_KB = 5120;
    private const SESSION_CACHES = 'gemini_caches';
    private const CACHE_SYSTEM_INSTRUCTION = 'You are an expert analyzing transcripts.';

    public function generate(Request $request): JsonResponse
    {
        $data = $request->validate([
            'prompt' => 'required|string|max:' . self::MAX_PROMPT_CHARS,
            'images' => 'nullable|array|max:' . self::MAX_IMAGES,
            'images.*' => 'image|max:' . self::MAX_IMAGE_KB,
            'cache_id' => 'nullable|string',
        ]);

        $cacheId = $data['cache_id'] ?? null;
        // A cache name is a handle on the app's Google project, so only ones this session created are usable.
        if ($cacheId && !in_array($cacheId, $request->session()->get(self::SESSION_CACHES, []), true)) {
            return response()->json(['message' => 'Unknown context cache.'], 422);
        }

        return $this->respond($request, fn (GeminiService $gemini) => [
            'text' => $gemini->generate($this->parts($data['prompt'], $request->file('images', [])), $cacheId),
        ]);
    }

    public function createCache(Request $request): JsonResponse
    {
        $data = $request->validate([
            'prompt' => 'required|string|max:' . self::MAX_PROMPT_CHARS,
            'image' => 'nullable|image|max:' . self::MAX_IMAGE_KB,
        ]);

        return $this->respond($request, function (GeminiService $gemini) use ($request, $data) {
            $id = $gemini->createCache(
                $this->parts($data['prompt'], array_filter([$request->file('image')])),
                self::CACHE_SYSTEM_INSTRUCTION
            );
            $request->session()->push(self::SESSION_CACHES, $id);

            return ['cache_id' => $id];
        });
    }

    /** @param  \Closure(GeminiService): array<string, mixed>  $work */
    private function respond(Request $request, \Closure $work): JsonResponse
    {
        try {
            return response()->json($work($this->service($request)));
        } catch (AiProviderException) {
            return response()->json(['message' => 'Gemini could not complete the request. Try again shortly.'], 502);
        } catch (\RuntimeException) {
            return response()->json(['message' => 'Gemini is not configured. Add your API key in settings.'], 422);
        }
    }

    /** The user's own saved Gemini key if there is one, otherwise the app's. */
    private function service(Request $request): GeminiService
    {
        $key = UserAiModelSetting::where('user_id', $request->user()->id)
            ->whereHas('aiModel', fn ($q) => $q->where('component_name', 'GeminiAPI'))
            ->whereNotNull('api_key')
            ->first()?->api_key;

        return new GeminiService($key);
    }

    /**
     * @param  array<int, \Illuminate\Http\UploadedFile>  $images
     * @return list<array<string, mixed>>
     */
    private function parts(string $prompt, array $images): array
    {
        $parts = [['text' => $prompt]];
        foreach ($images as $image) {
            $parts[] = ['inlineData' => [
                'mimeType' => $image->getMimeType(),
                'data' => base64_encode($image->get()),
            ]];
        }

        return $parts;
    }
}
