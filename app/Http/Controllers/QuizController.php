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
use Illuminate\Support\Facades\Log;

use function Pest\Laravel\json;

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

        // Get all files uploaded by the user, with their associated FileChunkQuestions
        $pdfs = \App\Models\PDF::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();
        $ppts = \App\Models\PPT::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();
        $pptxs = \App\Models\PPTX::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();
        $docs = \App\Models\DOC::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();
        $docxs = \App\Models\DOCX::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();


        return response()->json([
            'pdfs' => $pdfs,
            'ppts' => $ppts,
            'pptxs' => $pptxs,
            'docs' => $docs,
            'docxs' => $docxs,
        ]);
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

            $chunk = $this->chunkQuestionGenerator->findOrCreateChunkAndGenerateQuestions($fileModel, $currentFormat, null, 1000, $generateQuestions);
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

        $startTime = $request->input('start_time',$now);
        $endTime = $request->input('end_time', $endTime);


        $quiz = Quiz::create([
            'user_id' => $user->id,
            'chunk_ids' => $chunkIds,
            'passcode' => $passcode,
            'link_id' => Str::uuid()->toString(),
            'question_format' => $questionFormat,
            'time_limit' => $timeLimit,
            'start_time' => $startTime,
            'end_time' => $endTime,
        ]);

        return response()->json(['quiz' => $quiz]);
    }

    // Serve quiz questions chunk by chunk for quiz attempts with feed-forward question generation
    public function getQuizQuestions(Request $request, $linkId)
    {
        $user = $request->user();

        $quiz = Quiz::where('link_id', $linkId)->first(); //you can use the find static method too.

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
            //show a submit button here instead(at the frontend since they have reached the end of the quiz)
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

        // Generate questions for this chunk if needed (using the new method)
        $currentChunk = $this->chunkQuestionGenerator->generateQuestionsForChunkRecord($currentChunk, $format, true);

        // Also trigger generation for next chunk asynchronously (if exists and no questions)
        //This should be moved to a queue,to prevent slowing down the response time
        $nextIndex = $currentIndex + 1;
        if ($nextIndex < count($chunkIds)) {
            $nextChunkId = $chunkIds[$nextIndex];
            $nextChunk = FileChunkQuestion::find($nextChunkId);
            if ($nextChunk) {
                $this->chunkQuestionGenerator->generateQuestionsForChunkRecord($nextChunk, $format, true);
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

    //Get all Quizzes created by the user
    public function getUserQuizzes(Request $request)
    {
        $user = $request->user();

        // Get all quizzes created by the user
        $quizzes = Quiz::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();

        return response()->json(['quizzes' => $quizzes]);
    }
}
