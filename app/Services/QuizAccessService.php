<?php

namespace App\Services;

use App\Models\Quiz;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/**
 * Single place for "may this user touch this quiz right now" rules, so every
 * quiz endpoint (questions, drafts, submit) enforces the same passcode and window.
 */
class QuizAccessService
{
    private const SESSION_KEY_PREFIX = 'quiz_unlocked.';

    /**
     * @return JsonResponse|null An error response when access is denied, null when allowed.
     */
    public function deny(Request $request, Quiz $quiz, int $endGraceSeconds = 0): ?JsonResponse
    {
        if ($denied = $this->denyPasscode($request, $quiz)) {
            return $denied;
        }

        return $this->denyWindow($quiz, $endGraceSeconds);
    }

    private function denyPasscode(Request $request, Quiz $quiz): ?JsonResponse
    {
        if (!$quiz->passcode) {
            return null;
        }

        $sessionKey = self::SESSION_KEY_PREFIX . $quiz->id;
        $provided = $request->input('passcode');

        if ($provided) {
            if (!Hash::check($provided, $quiz->passcode)) {
                return response()->json(['message' => 'Invalid passcode'], 403);
            }
            // Remember the unlock so later calls (drafts, submit) need no passcode resend.
            $request->session()->put($sessionKey, true);
            return null;
        }

        if ($request->session()->get($sessionKey)) {
            return null;
        }

        return response()->json(['message' => 'Invalid passcode'], 403);
    }

    private function denyWindow(Quiz $quiz, int $endGraceSeconds): ?JsonResponse
    {
        $now = Carbon::now();

        if ($quiz->start_time && $now->lt($quiz->start_time)) {
            return response()->json(['message' => 'Quiz not started yet', 'starts_at' => $quiz->start_time->toDateTimeString()], 403);
        }
        if ($quiz->end_time && $now->gt($quiz->end_time->copy()->addSeconds($endGraceSeconds))) {
            return response()->json(['message' => 'Quiz expired', 'expired_at' => $quiz->end_time->toDateTimeString()], 403);
        }

        return null;
    }
}
