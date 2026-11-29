<?php

namespace App\Services;

use App\Interfaces\AIServiceInterface;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use App\Models\UserAiModelSetting;

class FallbackAIService implements AIServiceInterface
{
    /**
     * Priority order of providers for fallback.
     */
    protected array $priority = ['groq', 'gemini', 'deepseek', 'meta', 'openai'];

    /**
     * Map provider names to service classes.
     */
    protected array $serviceMap = [
        'groq' => GroqService::class,
        'gemini' => GeminiService::class,
        'deepseek' => DeepSeekService::class,
        'meta' => MetaAIService::class,
        'openai' => ChatGPT::class,
    ];

    /**
     * Resolve the best available AI service for the current user.
     *
     * 1. Check user's saved AI provider setting + API key
     * 2. Fall back to config default
     * 3. If that fails, try the priority chain
     */
    protected function resolveService(): AIServiceInterface
    {
        $user = Auth::user();

        // 1. User's preferred provider from settings
        if ($user) {
            $setting = UserAiModelSetting::where('user_id', $user->id)->first();
            if ($setting && !empty($setting->api_key)) {
                $provider = $setting->ai_model->component_name ?? $setting->ai_model->name;
                $provider = strtolower(str_replace(' ', '', $provider));

                if (isset($this->serviceMap[$provider])) {
                    $serviceClass = $this->serviceMap[$provider];
                    try {
                        return new $serviceClass($setting->api_key);
                    } catch (\Exception $e) {
                        Log::warning("Failed to initialize user's preferred AI provider {$provider}: " . $e->getMessage());
                    }
                }
            }
        }

        // 2. Config default provider
        $defaultProvider = config('ai.default', 'groq');
        if (isset($this->serviceMap[$defaultProvider])) {
            $serviceClass = $this->serviceMap[$defaultProvider];
            try {
                return new $serviceClass();
            } catch (\Exception $e) {
                Log::warning("Failed to initialize default AI provider {$defaultProvider}: " . $e->getMessage());
            }
        }

        // 3. Priority chain - try each provider until one works
        foreach ($this->priority as $provider) {
            if (!isset($this->serviceMap[$provider])) {
                continue;
            }
            $serviceClass = $this->serviceMap[$provider];
            try {
                return new $serviceClass();
            } catch (\Exception $e) {
                Log::warning("Failed to initialize AI provider {$provider}: " . $e->getMessage());
                continue;
            }
        }

        throw new \RuntimeException('No AI provider is available. Please configure an API key in Settings.');
    }

    public function prompt(string $prompt): string
    {
        $service = $this->resolveService();
        return $service->prompt($prompt);
    }

    public function generateTheoryQuestionsFromText(string $text): array
    {
        $service = $this->resolveService();
        return $service->generateTheoryQuestionsFromText($text);
    }

    public function generateObjectiveQuestionsFromText(string $text): array
    {
        $service = $this->resolveService();
        return $service->generateObjectiveQuestionsFromText($text);
    }
}
