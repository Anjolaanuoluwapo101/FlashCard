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

class QuizController extends Controller
{
    protected ChunkQuestionGeneratorService $chunkQuestionGenerator;

    public function __construct(ChunkQuestionGeneratorService $chunkQuestionGenerator)
    {
        $this->chunkQuestionGenerator = $chunkQuestionGenerator;
    }

    // List all uploaded files by the authenticated user
    public function listUserFiles(Request $request)
    {
        $user = $request->user();

        // Assuming files are stored in models like PDF, PPTX, DOCX, etc.
        // For simplicity, gather all FileChunkQuestions grouped by file info for the user
        $files = FileChunkQuestion::where('user_id', $user->id)
            ->select('file_id', 'file_type', 'file_hash')
            ->distinct()
            ->get();

        return response()->json(['files' => $files]);
    }

    // Generate all chunks for a selected file, preventing duplicates
    public function generateChunks(Request $request)
    {
        $user = $request->user();

        $validator = Validator::make($request->all(), [
            'file_id' => 'required|integer',
            'file_type' => 'required|string',
            'format' => 'required|string|in:objective,theory,mixed',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $fileId = $request->input('file_id');
        $fileType = $request->input('file_type');
        $format = $request->input('format');

        // Find the file model instance
        $fileModel = app($fileType)::find($fileId);
        if (!$fileModel) {
            return response()->json(['message' => 'File not found'], 404);
        }

        // Reset position to 0 to start chunking from beginning
        $fileModel->position = 0;
        $fileModel->save();

        $chunks = [];
        $chunkIndex = 0;

        while (true) {
            $currentFormat = $format;
            if ($format === 'mixed') {
                // Alternate format: even chunks objective, odd chunks theory
                $currentFormat = ($chunkIndex % 2 === 0) ? 'objective' : 'theory';
            }

            // Generate chunk instance without generating questions except for the first chunk
            $generateQuestions = ($chunkIndex === 0);

            $chunk = $this->chunkQuestionGenerator->getOrGenerateQuestionsForNextChunk($fileModel, $currentFormat, null, null, $generateQuestions);
            if ($chunk === null) {
                break; // No more chunks
            }
            if ($chunk === '</>') {
                return response()->json(['message' => 'Error generating chunk questions'], 500);
            }
            $chunks[] = $chunk;
            $chunkIndex++;
        }

        return response()->json(['chunks' => $chunks]);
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
            'time_limit' => 'nullable|integer|min:1', // in minutes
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

        $quiz = Quiz::create([
            'user_id' => $user->id,
            'chunk_ids' => $chunkIds,
            'passcode' => $passcode,
            'link_id' => Str::uuid()->toString(),
            'question_format' => $questionFormat,
            'time_limit' => $timeLimit,
            'start_time' => $now,
            'end_time' => $endTime,
        ]);

        return response()->json(['quiz' => $quiz]);
    }

    // Serve quiz questions chunk by chunk for quiz attempts with feed-forward question generation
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

        $chunkIds = $quiz->chunk_ids;
        if (empty($chunkIds)) {
            return response()->json(['message' => 'No chunks in quiz'], 404);
        }

        // Get current chunk index from request or default to 0
        $currentIndex = (int) $request->input('chunk_index', 0);
        if ($currentIndex >= count($chunkIds)) {
            return response()->json(['message' => 'No more chunks'], 404);
        }

        // Get the chunk ID to serve
        $currentChunkId = $chunkIds[$currentIndex];
        $currentChunk = FileChunkQuestion::find($currentChunkId);
        if (!$currentChunk) {
            return response()->json(['message' => 'Chunk not found'], 404);
        }

        // Determine question format for this chunk (support mixed)
        $format = $quiz->question_format;
        if ($format === 'mixed') {
            $format = ($currentIndex % 2 === 0) ? 'objective' : 'theory';
        }

        // Check if questions exist for this chunk, if not generate them (feed-forward)
        $hasObjective = $currentChunk->objectiveQuestions()->exists();
        $hasTheory = $currentChunk->theoryQuestions()->exists();

        if (!$hasObjective && !$hasTheory) {
            // Generate questions for this chunk
            $fileModel = app($currentChunk->file_type)::find($currentChunk->file_id);
            if ($fileModel) {
                $this->chunkQuestionGenerator->getOrGenerateQuestionsForNextChunk($fileModel, $format, $currentChunk->start_position);
            }
        }

        // Also trigger generation for next chunk asynchronously (if exists and no questions)
        $nextIndex = $currentIndex + 1;
        if ($nextIndex < count($chunkIds)) {
            $nextChunkId = $chunkIds[$nextIndex];
            $nextChunk = FileChunkQuestion::find($nextChunkId);
            if ($nextChunk) {
                $hasObjectiveNext = $nextChunk->objectiveQuestions()->exists();
                $hasTheoryNext = $nextChunk->theoryQuestions()->exists();
                if (!$hasObjectiveNext && !$hasTheoryNext) {
                    $fileModelNext = app($nextChunk->file_type)::find($nextChunk->file_id);
                    if ($fileModelNext) {
                        // Fire and forget, no need to wait
                        $this->chunkQuestionGenerator->getOrGenerateQuestionsForNextChunk($fileModelNext, $format, $nextChunk->start_position);
                    }
                }
            }
        }

        // Prepare questions to return
        $questions = ($format === 'objective') ? $currentChunk->objectiveQuestions : $currentChunk->theoryQuestions;

        return response()->json([
            'chunk_index' => $currentIndex,
            'total_chunks' => count($chunkIds),
            'chunk' => [
                'id' => $currentChunk->id,
                'start' => $currentChunk->start_position,
                'stop' => $currentChunk->stop_position,
                'questions' => $questions,
                'format' => $format,
            ],
            'chunk_ids' => $chunkIds,
        ]);
    }
}
