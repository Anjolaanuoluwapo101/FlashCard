<?php

namespace App\Providers;

use App\Interfaces\AIServiceInterface;
use App\Interfaces\ChunkSummarizerInterface;
use App\Services\FallbackAIService;
use App\Services\TransformersChunkSummarizer;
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

        $this->app->bind(ChunkSummarizerInterface::class, TransformersChunkSummarizer::class);
    }

    /**
     * Bootstrap services.
     */
    public function boot(): void
    {
        //
    }
}
