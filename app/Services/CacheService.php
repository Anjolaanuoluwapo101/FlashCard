<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;

class CacheService
{
    /**
     * Store a value in cache.
     */
    public function put(string $key, $value, int $seconds = 3600)
    {
        Cache::put($key, $value, $seconds);
    }

    /**
     * Retrieve a value from cache, or run the closure and cache the result.
     */
    public function remember(string $key, int $seconds, \Closure $callback)
    {
        return Cache::remember($key, $seconds, $callback);
    }

    /**
     * Retrieve a value from cache, or run the closure and cache the result (stale-while-revalidate).
     */
    public function flexible(string $key, array $periods, \Closure $callback)
    {
        return Cache::flexible($key, $periods, $callback);
    }

    /**
     * Remove a value from cache.
     */
    public function forget(string $key)
    {
        Cache::forget($key);
    }
}
