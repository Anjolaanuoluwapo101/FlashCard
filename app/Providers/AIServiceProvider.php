<?php

namespace App\Providers;

use App\Interfaces\AIServiceInterface;
use App\Services\MetaAIService;
use App\Services\DeepSeekService;
use Illuminate\Support\ServiceProvider;

class AIServiceProvider extends ServiceProvider
{
    /**
     * Register services.
     */
    public function register(): void
    {
        $this->app->bind(AIServiceInterface::class, function ($app) {
            $provider = config('ai.default', 'meta');

            return match ($provider) {
                'deepseek' => new DeepSeekService(),
                default => new MetaAIService(),
            };
        });
    }

    /**
     * Bootstrap services.
     */
    public function boot(): void
    {
        //
    }
}
