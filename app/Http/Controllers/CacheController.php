<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Services\CacheService;
use Illuminate\Http\JsonResponse;

class CacheController extends Controller
{
    protected $cache;

    public function __construct(CacheService $cache)
    {
        $this->cache = $cache;
    }

    // Get a cache value by key (simple get or remember)
    public function get(Request $request, string $key): JsonResponse
    {
        $value = $this->cache->remember($key, 60, function () {
            return null;
        });
        return response()->json(['key' => $key, 'value' => $value]);
    }

    // Store a cache value
    public function put(Request $request): JsonResponse
    {
        $request->validate([
            'key' => 'required|string',
            'value' => 'required',
            'ttl' => 'nullable|integer',
        ]);
        $ttl = $request->input('ttl', 3600);
        $this->cache->put($request->input('key'), $request->input('value'), $ttl);
        return response()->json(['status' => 'ok']);
    }

    // Remove a cache value
    public function forget(Request $request, string $key): JsonResponse
    {
        $this->cache->forget($key);
        return response()->json(['status' => 'ok']);
    }

    // Use Cache::remember with a custom closure
    public function remember(Request $request): JsonResponse
    {
        $request->validate([
            'key' => 'required|string',
            'ttl' => 'required|integer',
        ]);
        $key = $request->input('key');
        $ttl = $request->input('ttl');
        // For demo, just cache the value 'remembered' if not present
        $value = $this->cache->remember($key, $ttl, function () use ($key) {
            return 'remembered:' . $key;
        });
        return response()->json(['key' => $key, 'value' => $value]);
    }

    // Use Cache::flexible with a custom closure
    public function flexible(Request $request): JsonResponse
    {
        $request->validate([
            'key' => 'required|string',
            'periods' => 'required|array',
        ]);
        $key = $request->input('key');
        $periods = $request->input('periods');
        // For demo, just cache the value 'flexible' if not present
        $value = $this->cache->flexible($key, $periods, function () use ($key) {
            return 'flexible:' . $key;
        });
        return response()->json(['key' => $key, 'value' => $value]);
    }
}
