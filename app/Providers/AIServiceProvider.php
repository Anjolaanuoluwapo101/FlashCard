<?php

namespace App\Providers;

use App\Interfaces\AIServiceInterface;
use App\Services\FallbackAIService;
use Illuminate\Support\ServiceProvider;

class AIServiceProvider extends ServiceProvider
{
    /**
     * Register services.
     */
    public function register(): void
    {
        $this->app->bind(AIServiceInterface::class, function ($app) {
            return new FallbackAIService();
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
