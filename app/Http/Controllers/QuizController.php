<?php

namespace App\Http\Controllers;

use App\Models\Quiz;
use App\Models\FileChunkQuestion;
use App\Services\ChunkQuestionGeneratorService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Illuminate\Support\Facades\Log;

use function Pest\Laravel\json;

class QuizController extends Controller
{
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
            'chunk_ids.*' => 'integer|exists:file_chunk_questions,id',
            'passcode' => 'nullable|string',
            'question_format' => 'required|string|in:objective,theory,mixed',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'time_limit' => 'nullable|integer|min:1', // in minutes
            'start_time' => 'nullable|date_format:Y-m-d H:i:s',
            'end_time' => 'nullable|date_format:Y-m-d H:i:s|after:start_time',

        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $chunkIds = $request->input('chunk_ids');
        $passcode = $request->input('passcode');
        $questionFormat = $request->input('question_format');
        $timeLimit = $request->input('time_limit');

        $now = Carbon::now();
        $endTime = $timeLimit ? $now->copy()->addMinutes($timeLimit) : null;

        $startTime = $request->input('start_time', $now);
        $endTime = $request->input('end_time', $endTime);

        $quiz = Quiz::create([
            'user_id' => $user->id,
            'chunk_ids' => $chunkIds,
            'passcode' => $passcode,
            'title' => $request->input('title'),
            'description' => $request->input('description'),
            'link_id' => Str::uuid()->toString(),
            'question_format' => $questionFormat,
            'time_limit' => $timeLimit,
            'start_time' => $startTime,
            'end_time' => $endTime,
        ]);

        // Generate questions for the first chunk only, based on the selected format
        if (!empty($chunkIds)) {
            $firstChunkId = $chunkIds[0];
            $firstChunk = FileChunkQuestion::find($firstChunkId);
            if ($firstChunk) {
                $format = $questionFormat === 'mixed' ? 'objective' : $questionFormat;
                $this->chunkQuestionGenerator->generateQuestionsForChunkRecord($firstChunk, $format, true, $quiz->id);
            }
        }

        return response()->json(['quiz' => $quiz]);
    }

    // Serve quiz questions by paginating all questions tied to the quiz (by quiz_id), not by chunk
    public function getQuizQuestions(Request $request, $linkId)
    {
        $user = $request->user();
        $quiz = Quiz::where('link_id', $linkId)->first();
        if (!$quiz) {
            return response()->json(['message' => 'Quiz not found'], 404);
        }
        // Check passcode if set
        if ($quiz->passcode) {
            $providedPasscode = $request->input('passcode');
            if ($providedPasscode !== $quiz->passcode) {
                return response()->json(['message' => 'Invalid passcode'], 403);
            }
        }
        // Check time limits
        $now = Carbon::now();
        if ($quiz->start_time && $now->lt($quiz->start_time)) {
            return response()->json(['message' => 'Quiz not started yet'], 403);
        }
        if ($quiz->end_time && $now->gt($quiz->end_time)) {
            return response()->json(['message' => 'Quiz expired'], 403);
        }
        $format = $quiz->question_format;
        $chunkIds = $quiz->chunk_ids;
        if (empty($chunkIds)) {
            return response()->json(['message' => 'No chunks in quiz'], 404);
        }
        // Get all questions for this quiz (by quiz_id)
        $objectiveQuestions = \App\Models\ObjectiveQuestion::where('quiz_id', $quiz->id)->orderBy('id')->get();
        $theoryQuestions = \App\Models\TheoryQuestion::where('quiz_id', $quiz->id)->orderBy('id')->get();
        // Merge and sort by id for mixed
        $allQuestions = collect();
        if ($format === 'objective') {
            $allQuestions = $objectiveQuestions;
        } elseif ($format === 'theory') {
            $allQuestions = $theoryQuestions;
        } else { // mixed
            $allQuestions = $objectiveQuestions->concat($theoryQuestions)->sortBy('id')->values();
        }
        $totalQuestions = $allQuestions->count();
        // Pagination
        $page = max(1, (int) $request->input('page', 1));
        $perPage = (int) $request->input('per_page', 5); // default 1 question per page
        $offset = ($page - 1) * $perPage;
        $questionsPage = $allQuestions->slice($offset, $perPage)->values();
        $hasNextPage = $offset + $perPage < $totalQuestions;
        $hasPrevPage = $page > 1;
        $totalPages = (int) ceil($totalQuestions / $perPage);
        // Find the chunk for the current question (for backward compatibility in response)
        $currentQuestion = $questionsPage->first();
        $currentChunk = null;
        if ($currentQuestion) {
            $currentChunk = FileChunkQuestion::find($currentQuestion->file_chunk_question_id);
        }
        // --- Progress Tracking Logic ---
        $progress = $this->getQuizProgress($quiz, $user, $format);
        // --- End Progress Tracking ---
        return response()->json([
            'quiz' => [
                'id' => $quiz->id,
                'title' => $quiz->title,
                'description' => $quiz->description,
                'link_id' => $quiz->link_id,
                'question_format' => $quiz->question_format,
                'time_limit' => $quiz->time_limit,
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

        // For each quiz, get its chunk_ids (array of FileChunkQuestion IDs)
        foreach ($quizzes as $quiz) {
            $chunkIds = $quiz->chunk_ids; // This is an array
            $fileChunkQuestions = FileChunkQuestion::whereIn('id', $chunkIds)->get();
            $quiz['file_chunk_questions'] = $fileChunkQuestions; // Add to quiz object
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
            while (ob_get_level() > 0) {
                ob_end_flush();
            }
            ob_implicit_flush(1);

            $total = count($chunkIds);
            $processed = 0;
            $updates = [];
            foreach ($chunkIds as $index => $chunkId) {
                $chunk = \App\Models\FileChunkQuestion::find($chunkId);
                if ($chunk) {
                    $format = $quiz->question_format;
                    if ($format === 'mixed') {
                        // Alternate between objective and theory based on chunk index from the chunkIDs array
                        $format = ($index % 2 === 0) ? 'objective' : 'theory';

                    } else {
                        $format = strtolower($format);
                    }
                    // Generate questions for the chunk
                    app(\App\Services\ChunkQuestionGeneratorService::class)
                        ->generateQuestionsForChunkRecord($chunk, $format, true, $quiz->id);
                }
                $processed++;
                $update = [
                    'processed' => $processed,
                    'total' => $total,
                    'chunk_id_just_processed' => $chunkId,
                    'status' => 'done',
                    'timestamp' => time(),
                ];
                $quiz->generation_progress = json_encode($update);
                $quiz->save();
                $updates[] = $update;
                // Send progress update
                echo json_encode(['progress' => $updates]) . "\n";
                echo str_repeat(' ', 4096);
                flush();
                usleep(300000);
            }
            // Final response
            $quiz->save();
            echo json_encode(['message' => 'All questions generated successfully', 'progress' => $updates]);
        }, 200, [
            'Content-Type' => 'application/json',
            'Cache-Control' => 'no-cache',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    // New endpoint to fetch current generation progress for a quiz
    public function getQuizGenerationProgress(Request $request, $linkId)
    {
        $user = $request->user();
        $quiz = Quiz::where('link_id', $linkId)->first();

        if ($quiz->user_id !== $user->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        if (!$quiz) {
            return response()->json(['message' => 'Quiz not found'], 404);
        }
        $progress = $quiz->generation_progress ? json_decode($quiz->generation_progress, true) : [];
        return response()->json(['progress' => $progress]);
    }

    //This method helps to get all the total questions generated for a quiz so that pagination can be done on the frontend,specified for theory or objective questions
    public function getTotalQuestionsForQuiz(Request $request, $linkId){
        
    }
    
    /**
     * Get quiz progress for a user and format (objective/theory)
     */
    private function getQuizProgress($quiz, $user, $format)
    {
        $allQuestions = collect();
        if ($format === 'objective') {
            $allQuestions = \App\Models\ObjectiveQuestion::where('quiz_id', $quiz->id)->orderBy('id')->get()->map(function($q) {
                return ['id' => $q->id, 'type' => 'objective'];
            });
        } elseif ($format === 'theory') {
            $allQuestions = \App\Models\TheoryQuestion::where('quiz_id', $quiz->id)->orderBy('id')->get()->map(function($q) {
                return ['id' => $q->id, 'type' => 'theory'];
            });
        } else { // mixed
            $objs = \App\Models\ObjectiveQuestion::where('quiz_id', $quiz->id)->orderBy('id')->get()->map(function($q) {
                return ['id' => $q->id, 'type' => 'objective'];
            });
            $theos = \App\Models\TheoryQuestion::where('quiz_id', $quiz->id)->orderBy('id')->get()->map(function($q) {
                return ['id' => $q->id, 'type' => 'theory'];
            });
            $allQuestions = $objs->concat($theos)->sortBy('id')->values();
        }
        $totalQuestions = $allQuestions->count();
        $questionIds = $allQuestions->pluck('id')->all();
        // Get all drafts for this user and quiz
        $draftInstance = \App\Models\QuestionDraft::where('user_id', $user->id)
            ->whereIn('file_chunk_question_id', $quiz->chunk_ids)
            ->get();
        $drafts = [];
        foreach ($draftInstance as $draft) {
            if ($format === 'objective') {
                $drafts = $drafts + $draft->objective_answers;
            } elseif ($format === 'theory') {
                $drafts = $drafts + $draft->theory_answers;
            } else {
                $drafts = $drafts + $draft->objective_answers + $draft->theory_answers;
            }
        }
        $questionStatus = [];
        $attemptedCount = 0;
        foreach ($allQuestions as $q) {
            $key = $q['id'];
            $attempted = isset($drafts[$key]);
            $questionStatus[] = [
                'id' => $q['id'],
                'type' => $q['type'],
                'attempted' => $attempted
            ];
            if ($attempted) $attemptedCount++;
        }
        return [
            'total_questions' => $totalQuestions,
            'attempted_questions' => $attemptedCount,
            'question_status' => $questionStatus,
        ];
    }
}
