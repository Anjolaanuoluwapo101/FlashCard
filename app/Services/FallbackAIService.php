<?php

namespace App\Services;

use App\Exceptions\AiProviderException;
use App\Interfaces\AIServiceInterface;
use App\Models\UserAiModelSetting;
use Closure;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;

class FallbackAIService implements AIServiceInterface
{
    private const MAX_ATTEMPTS_PER_PROVIDER = 2;
    private const DEFAULT_RETRY_DELAY_MS = 1000;
    private const MICROS_PER_MILLI = 1000;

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

    public function __construct(private int $retryDelayMs = self::DEFAULT_RETRY_DELAY_MS)
    {
    }

    /**
     * Services to try in order: the signed-in user's own provider and key, the configured
     * default, then the rest of the priority chain. Built lazily so a missing key only costs
     * a skipped candidate.
     *
     * @return array<string, Closure(): AIServiceInterface>
     */
    protected function candidates(): array
    {
        $candidates = [];

        if ($user = $this->userService()) {
            $candidates['user:' . $user['provider']] = $user['make'];
        }

        $order = array_unique([config('ai.default', 'groq'), ...$this->priority]);
        foreach ($order as $provider) {
            if (isset($this->serviceMap[$provider])) {
                $class = $this->serviceMap[$provider];
                $candidates[$provider] = fn (): AIServiceInterface => new $class();
            }
        }

        return $candidates;
    }

    /**
     * @return array{provider: string, make: Closure(): AIServiceInterface}|null
     */
    private function userService(): ?array
    {
        $user = Auth::user();
        if (!$user) {
            return null;
        }

        $setting = UserAiModelSetting::with('aiModel')
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();
        $provider = $setting?->aiModel?->provider();
        $key = $setting?->api_key;
        if (!$provider || !$key || !isset($this->serviceMap[$provider])) {
            return null;
        }

        $class = $this->serviceMap[$provider];

        return ['provider' => $provider, 'make' => fn (): AIServiceInterface => new $class($key)];
    }

    /**
     * Run a call against each candidate until one succeeds. Transient failures (429, 5xx,
     * timeouts) get one more attempt on the same provider; anything else moves on.
     */
    private function run(Closure $call): mixed
    {
        $lastError = null;

        foreach ($this->candidates() as $label => $make) {
            try {
                $service = $make();
            } catch (\Throwable $e) {
                Log::warning("AI provider {$label} unavailable: " . $e->getMessage());
                continue;
            }

            for ($attempt = 1; $attempt <= self::MAX_ATTEMPTS_PER_PROVIDER; $attempt++) {
                try {
                    return $call($service);
                } catch (\Throwable $e) {
                    $lastError = $e;
                    Log::warning("AI provider {$label} failed (attempt {$attempt}): " . $e->getMessage());
                    if (!$this->isTransient($e) || $attempt === self::MAX_ATTEMPTS_PER_PROVIDER) {
                        break;
                    }
                    usleep($this->retryDelayMs * self::MICROS_PER_MILLI * $attempt);
                }
            }
        }

        throw new \RuntimeException(
            $lastError ? 'All AI providers failed. Please try again shortly.' : 'No AI provider is available. Please configure an API key in Settings.',
            0,
            $lastError
        );
    }

    private function isTransient(\Throwable $e): bool
    {
        return $e instanceof ConnectionException
            || ($e instanceof AiProviderException && $e->isRetryable());
    }

    public function prompt(string $prompt, array $options = []): string
    {
        return $this->run(fn (AIServiceInterface $s) => $s->prompt($prompt, $options));
    }

    public function generateTheoryQuestionsFromText(string $text): array
    {
        return $this->run(fn (AIServiceInterface $s) => $s->generateTheoryQuestionsFromText($text));
    }

    public function generateObjectiveQuestionsFromText(string $text): array
    {
        return $this->run(fn (AIServiceInterface $s) => $s->generateObjectiveQuestionsFromText($text));
    }
}
