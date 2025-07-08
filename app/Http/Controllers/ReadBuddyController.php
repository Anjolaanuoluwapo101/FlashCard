<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Services\CacheService;
use Illuminate\Support\Facades\Auth;

class ReadBuddyController extends Controller
{
    protected $cache;

    public function __construct(CacheService $cache)
    {
        $this->cache = $cache;
    }

    // Save notes for a PDF, scoped to the user
    public function saveNotes(Request $request)
    {
        $request->validate([
            'pdf_key' => 'required|string',
            'notes' => 'required|array',
        ]);
        $userId = $request->user()->id;
        $cacheKey = "readbuddy:notes:user:{$userId}:{$request->pdf_key}";
        $this->cache->put($cacheKey, $request->notes, 60 * 60 * 24 * 30); // 30 days
        return response()->json(['status' => 'ok']);
    }

    // Load notes for a PDF, scoped to the user
    public function loadNotes(Request $request, $pdf_key)
    {
        $userId = $request->user()->id;
        $cacheKey = "readbuddy:notes:user:{$userId}:{$pdf_key}";
        $notes = $this->cache->remember($cacheKey, 60 * 60 * 24 * 30, function () {
            return [];
        });
        return response()->json(['notes' => $notes]);
    }
}
