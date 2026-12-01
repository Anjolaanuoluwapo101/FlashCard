<?php

namespace App\Services;

use App\Interfaces\AIServiceInterface;
use Illuminate\Support\Facades\Log;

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
     * 1. Use the config default
     * 2. If that fails, try the priority chain
     */
    protected function resolveService(): AIServiceInterface
    {
        // 1. Config default provider
        $defaultProvider = config('ai.default', 'groq');
        if (isset($this->serviceMap[$defaultProvider])) {
            $serviceClass = $this->serviceMap[$defaultProvider];
            try {
                return new $serviceClass();
            } catch (\Exception $e) {
                Log::warning("Failed to initialize default AI provider {$defaultProvider}: " . $e->getMessage());
            }
        }

        // 2. Priority chain - try each provider until one works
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
