<?php

namespace App\Http\Controllers;

use App\Services\MasteryProgressService;
use Illuminate\Http\Request;

class MasteryController extends Controller
{
    public function __construct(
        protected MasteryProgressService $masteryService
    ) {
    }

    /**
     * Mastery progress data: module totals, trend over time, and the
     * per-chunk weak-area heatmap. Powers the Mastery page.
     */
    public function data(Request $request)
    {
        $user = $request->user();
        $days = max(7, min(90, (int) $request->input('days', 30)));

        return response()->json([
            'modules' => $this->masteryService->getModuleProgress($user->id),
            'trend' => $this->masteryService->getMasteryTrend($user->id, $days),
            'heatmap' => $this->masteryService->getWeakAreaHeatmap($user->id),
            'weak_areas' => $this->masteryService->getWeakAreas($user->id, 10),
        ]);
    }
}