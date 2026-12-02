<?php

namespace App\Http\Controllers;

use App\Models\Quiz;
use App\Models\FileChunkQuestion;
use App\Services\ChunkQuestionGeneratorService;
use App\Services\QuizAccessService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;
use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Illuminate\Support\Facades\Log;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;
use App\Models\QuizAttempt;
use App\Models\QuizResponse;
use App\Models\QuestionDraft;


class QuizController extends Controller
{
    private const DEFAULT_PER_PAGE = 5;
    private const MAX_PER_PAGE = 50;
    private const PROGRESS_SKIP_PAUSE_MICROS = 100000;
    private const PROGRESS_STEP_PAUSE_MICROS = 300000;

    // Matches the grace already allowed for time-limited submissions.
    private const SUBMIT_GRACE_SECONDS = 30;

    protected ChunkQuestionGeneratorService $chunkQuestionGenerator;

    public function __construct(ChunkQuestionGeneratorService $chunkQuestionGenerator)
    {
        $this->chunkQuestionGenerator = $chunkQuestionGenerator;
    }


    // Create a quiz from selected chunk IDs with optional passcode and time limit
    public function createQuiz(Request $request)
    {
        $user = $request->user();

        $validator = Validator::make($request->all(), [
            'chunk_ids' => 'required|array|min:1',
            'chunk_ids.*' => [
                'integer',
                // A quiz may only be built from the creator's own chunks.
                \Illuminate\Validation\Rule::exists('file_chunk_questions', 'id')->where('user_id', $user->id),
            ],
            'passcode' => 'nullable|string',
            'question_format' => 'required|string|in:objective,theory,mixed',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'time_limit' => 'nullable|integer|min:1', // in minutes
            'start_time' => 'nullable|date_format:Y-m-d H:i:s',
            'end_time' => 'nullable|date_format:Y-m-d H:i:s|after:start_time',
            'points_per_question' => 'nullable|integer|min:1',
            'negative_marking' => 'nullable|boolean',
            'negative_points_per_question' => 'nullable|integer|min:0',
            'allow_retake' => 'nullable|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $chunkIds = $request->input('chunk_ids');
        $passcode = $request->input('passcode');
        $questionFormat = $request->input('question_format');
        $timeLimit = $request->input('time_limit');
        $pointsPerQuestion = $request->input('points_per_question', 1);
        $negativeMarking = $request->input('negative_marking', false);
        $negativePointsPerQuestion = $request->input('negative_points_per_question', 0);
        $allowRetake = $request->boolean('allow_retake', false);

        $startTime = $request->input('start_time');
        $endTime = $request->input('end_time');

        $quiz = Quiz::create([
            'user_id' => $user->id,
            'chunk_ids' => $chunkIds,
            'passcode' => $passcode ? \Illuminate\Support\Facades\Hash::make($passcode) : null,
            'title' => $request->input('title'),
            'description' => $request->input('description'),
            'link_id' => Str::uuid()->toString(),
            'question_format' => $questionFormat,
            'time_limit' => $timeLimit,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'points_per_question' => $pointsPerQuestion,
            'negative_marking' => $negativeMarking,
            'negative_points_per_question' => $negativePointsPerQuestion,
            'allow_retake' => $allowRetake,
        ]);

        // Generate questions for the first chunk only, based on the selected format
        // Dispatch to a job if needed for performance
        if (!empty($chunkIds)) {
            $firstChunkId = $chunkIds[0];
            $firstChunk = FileChunkQuestion::find($firstChunkId);
            if ($firstChunk) {
                $format = $questionFormat === 'mixed' ? 'objective' : $questionFormat;
                $this->chunkQuestionGenerator->generateQuestionsForChunkRecord($firstChunk, $format, true);
                // Question generation is best-effort; quiz is created regardless of AI availability
            }
        }

        return response()->json(['quiz' => $quiz]);
    }


    /**
     * Returns a paginated list of questions for a quiz.
     *
     * @param Request $request
     * @param string $linkId
     * @return \Illuminate\Http\JsonResponse
     *
     * @throws \Illuminate\Auth\Access\AuthorizationException
     */
    public function getQuizQuestions(Request $request, $linkId)
    {
        $user = $request->user();
        $quiz = Quiz::where('link_id', $linkId)->first();
        if (!$quiz) {
            return response()->json(['message' => 'Quiz not found'], 404);
        }
        
        if ($denied = app(QuizAccessService::class)->deny($request, $quiz)) {
            return $denied;
        }
        $now = Carbon::now();

        // --- Live Attempt Timer Logic ---
        $timeLeft = null;
        if ($quiz->time_limit) {
            // Find or create a draft to track the start time
            $draft = QuestionDraft::firstOrCreate(
                ['user_id' => $user->id, 'quiz_id' => $quiz->id],
                ['objective_answers' => [], 'theory_answers' => []]
            );
            
            $startTime = $draft->created_at;
            $elapsedSeconds = $now->diffInSeconds($startTime);
            $totalAllowedSeconds = $quiz->time_limit * 60;
            $timeLeft = $totalAllowedSeconds - $elapsedSeconds;

            if ($timeLeft <= 0) {
                return response()->json(['message' => 'Time limit exceeded', 'time_up' => true], 403);
            }
        }
        // --- End Timer Logic ---

        $format = $quiz->question_format;
        $chunkIds = $quiz->chunk_ids;
        if (empty($chunkIds)) {
            return response()->json(['message' => 'No chunks in quiz'], 404);
        }

        $page = max(1, (int) $request->input('page', 1));
        $perPage = min(self::MAX_PER_PAGE, max(1, (int) $request->input('per_page', self::DEFAULT_PER_PAGE)));
        $offset = ($page - 1) * $perPage;

        // Fetch questions by chunk_ids
        if ($format === 'objective') {
            $query = ObjectiveQuestion::whereIn('file_chunk_question_id', $chunkIds)->orderBy('id');
            $totalQuestions = $query->count();
            $questionsPage = $query->skip($offset)->take($perPage)->get();
        } elseif ($format === 'theory') {
            $query = TheoryQuestion::whereIn('file_chunk_question_id', $chunkIds)->orderBy('id');
            $totalQuestions = $query->count();
            $questionsPage = $query->skip($offset)->take($perPage)->get();
        } else { // mixed
            $objectiveQuery = ObjectiveQuestion::select('id', DB::raw("'objective' as type"), 'created_at')
                ->whereIn('file_chunk_question_id', $chunkIds);
            $theoryQuery = TheoryQuestion::select('id', DB::raw("'theory' as type"), 'created_at')
                ->whereIn('file_chunk_question_id', $chunkIds);
            // Ids overlap between the two tables, so order by type first to keep pages stable and gap-free.
            $unionQuery = $objectiveQuery->unionAll($theoryQuery)->orderBy('type')->orderBy('id');
            $results = $unionQuery->skip($offset)->take($perPage)->get();

            $totalQuestions = ObjectiveQuestion::whereIn('file_chunk_question_id', $chunkIds)->count()
                + TheoryQuestion::whereIn('file_chunk_question_id', $chunkIds)->count();

            $objectiveIds = [];
            $theoryIds = [];
            foreach ($results as $row) {
                if ($row->type === 'objective') $objectiveIds[] = $row->id;
                else $theoryIds[] = $row->id;
            }
            $objectiveQuestions = ObjectiveQuestion::whereIn('id', $objectiveIds)->get()->keyBy('id');
            $theoryQuestions = TheoryQuestion::whereIn('id', $theoryIds)->get()->keyBy('id');
            $questionsPage = $results
                ->map(fn ($row) => $row->type === 'objective' ? $objectiveQuestions->get($row->id) : $theoryQuestions->get($row->id))
                ->filter()
                ->values();
        }

        $hasNextPage = $offset + $perPage < $totalQuestions;
        $hasPrevPage = $page > 1;
        $totalPages = (int) ceil($totalQuestions / $perPage);

        $currentQuestion = $questionsPage->first();
        $currentChunk = null;
        if ($currentQuestion) {
            $currentChunk = FileChunkQuestion::find($currentQuestion->file_chunk_question_id);
        }

        $progress = $this->getQuizProgress($quiz, $user, $format);

        return response()->json([
            'quiz' => [
                'id' => $quiz->id,
                'title' => $quiz->title,
                'description' => $quiz->description,
                'link_id' => $quiz->link_id,
                'question_format' => $quiz->question_format,
                'time_limit' => $quiz->time_limit,
                'time_left' => $timeLeft, // Return seconds left
                'start_time' => $quiz->start_time ? $quiz->start_time->toDateTimeString() : null,
                'end_time' => $quiz->end_time ? $quiz->end_time->toDateTimeString() : null,
            ],
            'page' => $page,
            'per_page' => $perPage,
            'total_questions' => $totalQuestions,
            'has_next_page' => $hasNextPage,
            'has_prev_page' => $hasPrevPage,
            'total_pages' => $totalPages,
            'chunk' => [
                'id' => $currentChunk ? $currentChunk->id : null,
                'start' => $currentChunk ? $currentChunk->start_position : null,
                'stop' => $currentChunk ? $currentChunk->stop_position : null,
                'summary' => $currentChunk ? $currentChunk->summary : null,
                'questions' => $questionsPage,
                'format' => $format,
            ],
            'progress' => $progress,
        ]);
    }

    //Get all Quizzes created by the user
    public function getUserQuizzes(Request $request)
    {
        $user = $request->user();

        // Get all quizzes created by the user
        $quizzes = Quiz::where('user_id', $user->id)->get();
        $now = Carbon::now();

        // Load related rows once for the whole list instead of three queries per quiz.
        $allChunkIds = $quizzes->flatMap(fn ($q) => is_array($q->chunk_ids) ? $q->chunk_ids : [])->unique()->values();
        $chunksById = $allChunkIds->isEmpty()
            ? collect()
            : FileChunkQuestion::whereIn('id', $allChunkIds)->orderBy('id')->get()->keyBy('id');
        $quizIds = $quizzes->pluck('id');
        $attemptsByQuiz = QuizAttempt::where('user_id', $user->id)
            ->whereIn('quiz_id', $quizIds)
            ->where('status', 'submitted')
            // Newest first, so retakes link to the latest attempt rather than the first one.
            ->orderByDesc('id')
            ->get()
            ->unique('quiz_id')
            ->keyBy('quiz_id');
        $draftQuizIds = QuestionDraft::where('user_id', $user->id)
            ->whereIn('quiz_id', $quizIds)
            ->pluck('quiz_id')
            ->flip();

        foreach ($quizzes as $quiz) {
            $quizChunks = collect(is_array($quiz->chunk_ids) ? $quiz->chunk_ids : [])
                ->map(fn ($id) => $chunksById->get($id))
                ->filter()
                ->sortBy('id')
                ->values();
            $quiz['file_chunk_questions'] = $quizChunks;
            $quiz->preloadedChunks = $quizChunks->map(fn ($c) => $c->only(['id', 'summary']));

            // 1. Availability Status
            $availabilityStatus = 'active';
            if ($quiz->start_time && $now->lt($quiz->start_time)) {
                $availabilityStatus = 'scheduled';
            } elseif ($quiz->end_time && $now->gt($quiz->end_time)) {
                $availabilityStatus = 'expired';
            }
            $quiz['availability_status'] = $availabilityStatus;

            // 2. Passcode Flag
            $quiz['requires_passcode'] = !empty($quiz->passcode);

            // 3. Attempt Status
            $attempt = $attemptsByQuiz->get($quiz->id);
            $quiz['is_attempted'] = !!$attempt;
            if ($attempt) {
                $quiz['attempt_id'] = $attempt->id;
            }

            // 4. Draft Status
            $quiz['has_draft'] = $draftQuizIds->has($quiz->id);
        }

        return response()->json(['quizzes' => $quizzes]);
    }

    //Generate all questions for a quiz
    //Ideally this should be pushed to a queue for better performance
    //This method is used to generate questions for all chunks in a quiz, useful for pre-generating questions before quiz attempts
    public function generateAllQuestionsForQuiz(Request $request, $linkId)
    {
        $user = $request->user();
        $quiz = Quiz::where('link_id', $linkId)->first();

        if (!$quiz) {
            return response()->json(['message' => 'Quiz not found'], 404);
        }
        if ($quiz->user_id !== $user->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }
        $chunkIds = $quiz->chunk_ids;
        if (empty($chunkIds)) {
            return response()->json(['message' => 'No chunks in quiz'], 404);
        }

        return new StreamedResponse(function () use ($quiz, $chunkIds) {
            // Generation can outlast PHP's execution limit on non-CLI servers.
            set_time_limit(0);
            while (ob_get_level() > 0) {
                ob_end_flush();
            }
            ob_implicit_flush(1);

            $total = count($chunkIds);
            $processed = 0;
            $failed = 0;
            $updates = [];
            $report = function (int $chunkId, string $status, int $pauseMicros) use ($quiz, $total, &$processed, &$failed, &$updates): void {
                $update = [
                    'processed' => $processed,
                    'total' => $total,
                    'failed' => $failed,
                    'chunk_id_just_processed' => $chunkId,
                    'status' => $status,
                    'timestamp' => time(),
                ];
                $quiz->generation_progress = json_encode($update);
                $quiz->save();
                $updates[] = $update;
                echo json_encode(['progress' => $updates]) . "
";
                echo str_repeat(' ', 4096);
                flush();
                usleep($pauseMicros);
            };

            foreach ($chunkIds as $index => $chunkId) {
                $chunk = FileChunkQuestion::find($chunkId);
                $format = $quiz->question_format === 'mixed'
                    ? (($index % 2 === 0) ? 'objective' : 'theory')
                    : strtolower($quiz->question_format);

                if (!$chunk) {
                    Log::error("Chunk ID $chunkId is missing for quiz $quiz->id");
                    $processed++;
                    $failed++;
                    $report($chunkId, 'error', self::PROGRESS_STEP_PAUSE_MICROS);
                    continue;
                }

                $questionModel = $format === 'theory' ? TheoryQuestion::class : ObjectiveQuestion::class;
                if ($questionModel::where('file_chunk_question_id', $chunkId)->exists()) {
                    $processed++;
                    $report($chunkId, 'skipped (already exists)', self::PROGRESS_SKIP_PAUSE_MICROS);
                    continue;
                }

                $response = app(ChunkQuestionGeneratorService::class)
                    ->generateQuestionsForChunkRecord($chunk, $format, true);
                $processed++;
                if (!$response) {
                    Log::error("Error generating questions for chunk ID $chunkId in quiz $quiz->id");
                    $failed++;
                    $report($chunkId, 'error', self::PROGRESS_STEP_PAUSE_MICROS);
                    continue;
                }
                $report($chunkId, 'done', self::PROGRESS_STEP_PAUSE_MICROS);
            }

            if ($failed === 0) {
                $message = 'All questions generated successfully';
            } elseif ($failed < $total) {
                $message = 'Questions were generated for ' . ($total - $failed) . " of $total sections; $failed failed.";
            } else {
                $message = 'No questions could be generated. Try again in a moment.';
            }
            echo json_encode(['message' => $message, 'failed' => $failed, 'total' => $total, 'progress' => $updates]);
        }, 200, [
            'Content-Type' => 'application/json',
            'Cache-Control' => 'no-cache',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    /**
     * Renders the attempt page only once generation has finished and left at least
     * one question to answer. Quizzes are shared by link, so this is not owner-only.
     */
    public function attemptPage(string $linkId)
    {
        $quiz = Quiz::where('link_id', $linkId)->firstOrFail();
        $progress = $quiz->generation_progress ? json_decode($quiz->generation_progress, true) : null;

        $finished = is_array($progress)
            && isset($progress['processed'], $progress['total'])
            && $progress['processed'] == $progress['total'];
        if (!$finished) {
            abort(409, 'Quiz questions are not ready yet.');
        }

        $chunkIds = $quiz->chunk_ids ?? [];
        $format = strtolower((string) $quiz->question_format);
        $hasQuestions = ($format !== 'theory' && ObjectiveQuestion::whereIn('file_chunk_question_id', $chunkIds)->exists())
            || ($format !== 'objective' && TheoryQuestion::whereIn('file_chunk_question_id', $chunkIds)->exists());
        if (!$hasQuestions) {
            abort(422, 'No questions could be generated for this quiz. Try generating it again.');
        }

        return \Inertia\Inertia::render('QuizAttempt', ['linkId' => $linkId]);
    }

    // Get quiz generation progress by linkId
    // This method returns the progress of question generation for a quiz
    public function getQuizGenerationProgress(Request $request, $linkId)
    {
        $user = $request->user();
        $quiz = Quiz::where('link_id', $linkId)->first();

        if (!$quiz) {
            return response()->json(['message' => 'Quiz not found'], 404);
        }

        if ($quiz->user_id !== $user->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }
        $progress = $quiz->generation_progress ? json_decode($quiz->generation_progress, true) : [];
        return response()->json(['progress' => $progress]);
    }

    /**
     * Get quiz progress for a user and format (objective/theory)
     * Updated: No longer uses quiz_id for question association. Uses chunk_ids only.
     */
    public function getQuizProgress($quiz, $user, $format): array
    {
        try {
            // 1. Get all question IDs and types for this quiz and format using chunk_ids
            $chunkIds = $quiz->chunk_ids;
            if (empty($chunkIds)) {
                return [
                    'total_questions' => 0,
                    'attempted_questions' => 0,
                    'question_status' => [],
                ];
            }
            if ($format === 'mixed') {
                $objs = ObjectiveQuestion::select('id')->whereIn('file_chunk_question_id', $chunkIds)->get()->map(fn($q) => ['id' => $q->id, 'type' => 'objective']);
                $theos = TheoryQuestion::select('id')->whereIn('file_chunk_question_id', $chunkIds)->get()->map(fn($q) => ['id' => $q->id, 'type' => 'theory']);
                $allQuestions = $objs->merge($theos)->sortBy('id')->values();
            } else {
                $questionQuery = ($format === 'objective') ? ObjectiveQuestion::query() : TheoryQuestion::query();
                $allQuestions = $questionQuery->select('id')
                    ->whereIn('file_chunk_question_id', $chunkIds)
                    ->orderBy('id')
                    ->get()
                    ->map(fn($q) => ['id' => $q->id, 'type' => $format]);
            }

            // 2. Get all drafts for this user and quiz, only answer keys
            $draftInstances = QuestionDraft::where('user_id', $user->id)
                ->where('quiz_id', $quiz->id)
                ->get(['objective_answers', 'theory_answers']);

            // 3. Build a set of attempted question IDs
            // Keyed by "type:id": the two tables share id ranges, and array_merge would renumber integer keys.
            $attemptedIds = [];
            foreach ($draftInstances as $draft) {
                foreach (['objective' => $draft->objective_answers, 'theory' => $draft->theory_answers] as $type => $answers) {
                    if ($format !== 'mixed' && $format !== $type) {
                        continue;
                    }
                    foreach (array_keys($answers ?? []) as $id) {
                        $attemptedIds[$type . ':' . $id] = true;
                    }
                }
            }

            // 4. Build status array
            $attemptedCount = 0;
            $questionStatus = array_map(function ($q) use (&$attemptedCount, $attemptedIds) {
                $attempted = isset($attemptedIds[$q['type'] . ':' . $q['id']]);
                if ($attempted) $attemptedCount++;
                return [
                    'id' => $q['id'],
                    'type' => $q['type'],
                    'attempted' => $attempted
                ];
            }, $allQuestions->toArray());

            return [
                'total_questions' => count($allQuestions),
                'attempted_questions' => $attemptedCount,
                'question_status' => $questionStatus,
            ];
        } catch (\Exception $e) {
            Log::error("Error at getQuizProgress: " . $e->getMessage());
            // Callers index the returned array, so surface the failure instead of returning a response.
            throw $e;
        }
    }

    
    /**
     * Submit the quiz for the current user.
     *
     * @param Request $request
     * @param string $linkId
     * @return SymfonyComponentHttpFoundationStreamedResponse|IlluminateHttpJsonResponse
     */

    public function submitQuiz(Request $request, $linkId)
    {
        $user = $request->user();
        $quiz = Quiz::where("link_id", $linkId)->first();
        if (!$quiz) {
            return response()->json(["message" => "Quiz not found."], 404);
        }

        if ($denied = app(QuizAccessService::class)->deny($request, $quiz, self::SUBMIT_GRACE_SECONDS)) {
            return $denied;
        }

        // --- Prevent retake (unless allowed) ---
        $existingAttempt = QuizAttempt::where('user_id', $user->id)
            ->where('quiz_id', $quiz->id)
            ->where('status', 'submitted')
            ->first();

        if ($existingAttempt && !$quiz->allow_retake) {
            return response()->json([
                "message" => "You have already submitted this quiz. Retakes are not allowed.",
                "submitted_at" => $existingAttempt->submitted_at,
            ], 409);
        }

        // Check if all questions are attempted using getQuizProgress
        $progress = $this->getQuizProgress($quiz, $user, $quiz->question_format);
        if (!is_array($progress) || !isset($progress["total_questions"], $progress["attempted_questions"])) {
            return response()->json(["message" => "Could not determine quiz progress."], 500);
        }

        // --- Time Limit Validation on Submission ---
        $draft = QuestionDraft::where('user_id', $user->id)->where('quiz_id', $quiz->id)->first();
        if ($quiz->time_limit && !$draft) {
            // The draft created when questions are first served is the only start record.
            return response()->json(["message" => "This timed quiz was never started. Open it again to begin.", "not_started" => true], 409);
        }
        if ($quiz->time_limit && $draft) {
            $maxSubmissionTime = $draft->created_at->addMinutes($quiz->time_limit)->addSeconds(30); // 30s grace period
            if (now()->gt($maxSubmissionTime)) {
                return response()->json(["message" => "Time limit exceeded. Submission rejected.", "time_up" => true], 403);
            }
        }
        // --- End Time Validation ---

        $forceSubmit = $request->input("force", false);
        $allAttempted = $progress["attempted_questions"] >= $progress["total_questions"];

        // If not all questions attempted and force is not set, send warning via stream
        if (!$allAttempted && !$forceSubmit) {
            $unattempted = $progress["total_questions"] - $progress["attempted_questions"];

            return response()->json([
                "warning" => true,
                "message" => "Warning: {$unattempted} question(s) not attempted. Submit anyway?",
                "progress" => $progress,
                "confirm_required" => true,
            ]);
        }

        // --- Get draft and save responses ---
        $draft = QuestionDraft::where('user_id', $user->id)
            ->where('quiz_id', $quiz->id)
            ->first();

        // Serialise per user so two concurrent submits can't both pass the retake check.
        $quizAttempt = DB::transaction(function () use ($user, $quiz, $draft) {
            User::whereKey($user->id)->lockForUpdate()->first();

            $already = QuizAttempt::where('user_id', $user->id)
                ->where('quiz_id', $quiz->id)
                ->where('status', 'submitted')
                ->exists();
            if ($already && !$quiz->allow_retake) {
                return null;
            }

            $attempt = QuizAttempt::create([
                'user_id' => $user->id,
                'quiz_id' => $quiz->id,
                'status' => 'submitted',
                'grading_status' => 'pending',
                'submitted_at' => now(),
            ]);
            $this->recordQuizResponses($attempt, $draft);

            return $attempt;
        });

        if (!$quizAttempt) {
            return response()->json([
                "message" => "You have already submitted this quiz. Retakes are not allowed.",
            ], 409);
        }

        // Objective answers are graded now so weak areas are known immediately; theory grading calls the AI,
        // so it runs after the response is sent (on the queue when a worker exists) and the attempt stays
        // 'pending' until it finishes; the results page polls for it.
        app(\App\Services\GradingService::class)->gradeObjectiveResponses($quizAttempt);
        $hasTheory = QuizResponse::where('quiz_attempt_id', $quizAttempt->id)
            ->where('question_type', '!=', 'objective')
            ->exists();
        if ($hasTheory) {
            \App\Jobs\GradeQuizJob::dispatch($quizAttempt)->afterResponse();
        } else {
            \App\Jobs\GradeQuizJob::dispatchSync($quizAttempt);
        }
        app(\App\Services\MasteryProgressService::class)->forgetUser($user->id);

        // --- Compute weak question set (incorrect answers) for Study Buddy sync ---
        // Typed pairs are authoritative; the plain id list stays for older clients.
        $weakResponses = QuizResponse::where('quiz_attempt_id', $quizAttempt->id)
            ->where('is_correct', false)
            ->get(['question_id', 'question_type']);
        $weakQuestions = $weakResponses
            ->map(fn ($r) => ['id' => $r->question_id, 'type' => $r->question_type])
            ->unique(fn ($w) => $w['type'] . ':' . $w['id'])
            ->values()
            ->all();
        $weakQuestionIds = $weakResponses->pluck('question_id')->unique()->values()->toArray();

        // --- Clear the draft ---
        if ($draft) {
            $draft->delete();
        }


        // --- Return a summary ---
        return response()->json([
            "message" => "Quiz submitted successfully! Results will be available shortly.",
            "quiz_id" => $quiz->id,
            "attempted_questions" => $progress["attempted_questions"],
            "total_questions" => $progress["total_questions"],
            "submitted_at" => $quizAttempt->submitted_at->toDateTimeString(),
            "locked" => true,
            "weak_question_ids" => $weakQuestionIds, // For Study Buddy weak-area drill
            "weak_questions" => $weakQuestions,
            // Theory answers may still be queued, so their misses can be absent here.
            "weak_questions_final" => $quizAttempt->fresh()->grading_status === 'completed',
            "attempt" => [
                "id" => $quizAttempt->id,
                "status" => $quizAttempt->status,
                "grading_status" => $quizAttempt->grading_status,
                "submitted_at" => $quizAttempt->submitted_at,
            ],
        ]);
    }


    /**
     * Delete a quiz by ID.
     */
    public function deleteQuiz(Request $request, $id)
    {
        $user = $request->user();
        $quiz = Quiz::find($id);

        if (!$quiz) {
            return response()->json(['message' => 'Quiz not found'], 404);
        }

        if ($quiz->user_id !== $user->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $quiz->delete();
        app(MasteryProgressService::class)->forgetUser($user->id);

        return response()->json(['success' => true, 'message' => 'Quiz deleted successfully']);
    }

    /**
     * Record individual quiz responses for grading
     */
    protected function recordQuizResponses($quizAttempt, $draft): void
    {
        if (!$draft) {
            return;
        }

        // Record objective responses
        foreach ($draft->objective_answers ?? [] as $qId => $optionText) {
            \App\Models\QuizResponse::create([
                'quiz_attempt_id' => $quizAttempt->id,
                'question_id' => $qId,
                'question_type' => 'objective',
                'user_answer' => ['option_text' => $optionText],
            ]);
        }

        // Record theory responses
        foreach ($draft->theory_answers ?? [] as $qId => $answerText) {
            \App\Models\QuizResponse::create([
                'quiz_attempt_id' => $quizAttempt->id,
                'question_id' => $qId,
                'question_type' => 'theory',
                'user_answer' => ['answer_text' => $answerText],
            ]);
        }
    }
}
