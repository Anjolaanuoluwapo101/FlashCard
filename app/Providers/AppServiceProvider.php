<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Per-user (IP when guest) budget for routes that call an AI provider; tunable without a deploy.
        RateLimiter::for('ai', fn (Request $request) => Limit::perMinute((int) config('services.ai_rate_limit_per_minute', 30))
            ->by($request->user()?->id ?: $request->ip()));
    }
}
