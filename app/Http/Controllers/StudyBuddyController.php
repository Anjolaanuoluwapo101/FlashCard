<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Http\Requests\FileUploadRequest;
use App\Models\StudyBuddySession;
use App\Models\Quiz;
use App\Models\QuestionComplexity;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;
use App\Services\ChunkQuestionGeneratorService;
use App\Models\FileChunkQuestion;
use App\Models\QuestionDraft;
use App\Models\DOCX;
use App\Models\PPT;
use App\Models\PPTX;
use App\Models\PDF;
use app\Factories\FileModelFinder;
use Illuminate\Support\Facades\Log;
use App\Models\StudyBuddyAttempt;


class StudyBuddyController extends Controller
{
    // Start a new Study Buddy session
    public function startSession(Request $request)
    {
        $request->validate([
            'quiz_id' => 'required|exists:quizzes,id',
            'current_mode' => 'required|in:objective,theory,mixed',
        ]);
        $userId = $request->user()->id;
        $quizId = $request->input('quiz_id');

        // Resume if session exists
        $quiz = Quiz::where('id', $quizId)->first();
        $session = StudyBuddySession::where('user_id', $userId)
            ->where('quiz_id', $quizId)
            ->first();

        if (!$session) {
            $session = StudyBuddySession::create([
                'user_id' => $userId,
                'quiz_id' => $quizId,
                'current_chunk_index' => 0,
                'current_mode' => $request->input('current_mode'),
                'progress' => [],
            ]);
        }
        return response()->json([
            'session_id' => $session->id,
            'quiz_id' => $quizId,
            'current_chunk_index' => $session->current_chunk_index,
            'current_mode' => $session->current_mode,
            'progress' => $session->progress,
            'quiz' => $quiz
        ]);
    }

    // Upload file(s) and chunk them (accepts file upload or file hash(es))
    // public function upload(FileUploadRequest $request, ChunkQuestionGeneratorService $chunkService)
    // {
    //     $user = $request->user();
    //     if (!$user) {
    //         return response()->json(['error' => 'Unauthorized'], 401);
    //     }

    //     $fileHandler = app(FileHandler::class);
    //     $fileModelFinder = app(FileModelFinder::class);
    //     $results = [];

    //     // Accept either uploaded files or file_hashes (array or string)
    //     $fileHashes = $request->input('file_hashes', []);
    //     if (is_string($fileHashes)) {
    //         $fileHashes = [$fileHashes];
    //     }
    //     var_dump($fileHashes);

    //     if ($request->hasFile('files')) {
    //         $files = $request->allFiles()['files'];
    //     }

    //     if (!empty($files)) {
    //         // Handle uploaded files via FileHandler
    //         $fileUploadResponse = $fileHandler->upload($request);
    //         // echo $fileUploadResponse;

    //         $fileUploadData = $fileUploadResponse->getData(true);
    //         // var_dump($fileUploadData);
    //         $fileUploadData = $fileUploadData['results'] ?? [];
    //         foreach ($fileUploadData as $index => $result) {
    //             echo "Not empty";
    //             // echo $result;
    //             if (empty($result['text_file_path'])) continue;

    //             $fileType = $result['file_type'];
    //             $fileModel = null;
    //             switch ($fileType) {
    //                 case 'pdf':
    //                     $fileType = PDF::class;
    //                     break;
    //                 case 'docx':
    //                     $fileType = DOCX::class;
    //                     break;
    //                 case 'pptx':
    //                     $fileType = PPTX::class;
    //                     break;
    //                 case 'ppt':
    //                     $fileType = PPT::class;
    //                     break;
    //                 default:
    //                     continue 2;
    //             }
    //             echo $result['existing']['hash'];
    //             $fileModels = $fileType::where('user_id', $user->id)
    //                 // ->where('stored_text_file_path', '=', $result['text_file_path'])
    //                 ->where('hash', '=', $result['existing']['hash'])
    //                 // ->latest()
    //                 ->get(); // Get the latest instance
    //             var_dump($fileModels);
    //             $fileModel = $fileModels->first();
    //             if ($fileModel) {
    //                 $results[] = $fileModel;
    //             }
    //         }
    //     }
    //     // Handle file hashes (fetch existing file models)
    //     if (!empty($fileHashes)) {
    //         foreach ($fileHashes as $hash) {
    //             $fileModel = $fileModelFinder->findByHash($hash);
    //             if ($fileModel && $fileModel->user_id === $user->id) {
    //                 $results[] = $fileModel;
    //             }
    //         }
    //     }

    //     if (empty($results)) {
    //         return response()->json(['error' => 'No valid files found for processing.'], 422);
    //     }

    //     //Create a new Quiz under which all questions will be stored
    //     $quiz = Quiz::create([
    //         'user_id' => $user->id,
    //         'title' => $request->input('title', 'Untitled'),
    //         'link_id' =>  bin2hex(random_bytes(8))
    //     ]);

    //     foreach ($results as $fileModel) {
    //         $chunks = $chunkService->generateAllChunksForFile($fileModel, 1000);
    //         if ($chunks == []) {
    //             Log::warning("Chunking failed for file: " . $fileModel->stored_text_file_path);
    //         }
    //         $progress = [];
    //         foreach ($chunks as $i => $chunk) {
    //             $progress[] = [
    //                 'chunk_id' => $chunk['id'] ?? $chunk->id,
    //                 'start_position' => $chunk['start_position'] ?? $chunk->start_position,
    //                 'stop_position' => $chunk['stop_position'] ?? $chunk->stop_position,
    //                 'questions_generated' => $i === 0,
    //             ];
    //         }
    //         $quiz->chunk_ids = array_map(fn($c) => $c['id'] ?? $c->id, $chunks);
    //         $quiz->chunk_progress = $progress;
    //         $quiz->save();
    //         // Only generate questions for the first chunk
    //         if (count($chunks) > 0) {
    //             $firstChunkId = is_array($chunks[0]) ? $chunks[0]['id'] : $chunks[0]->id;
    //             $firstChunkModel = FileChunkQuestion::find($firstChunkId);
    //             if ($firstChunkModel) {
    //                 $chunkService->generateQuestionsForChunkRecord($firstChunkModel, 'objective', true, $quiz->id);
    //                 $chunkService->generateQuestionsForChunkRecord($firstChunkModel, 'theory', true, $quiz->id);
    //             }
    //         }
    //     }
    //     return response()->json([
    //         'quiz_id' => $quiz->id,
    //         'link_id' => $quiz->link_id,
    //         'chunks_count' => count($chunks),
    //         'first_chunk_index' => 0,
    //         'chunk_progress' => $progress,
    //     ]);
    // }

    public function upload(FileUploadRequest $request, ChunkQuestionGeneratorService $chunkService)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['error' => 'Unauthorized'], 401);
        }

        $fileHandler = app(FileHandler::class);
        $fileModelFinder = app(FileModelFinder::class);
        $results = [];

        // Accept either uploaded files or file_hashes (array or string)
        $fileHashes = $request->input('file_hashes', []);
        if (is_string($fileHashes)) {
            $fileHashes = array_filter(array_map('trim', explode(',', $fileHashes)));
        }

        // Handle uploaded files
        if ($request->hasFile('files')) {
            $files = $request->allFiles()['files'];
            $fileUploadResponse = $fileHandler->upload($request);
            $fileUploadData = $fileUploadResponse->getData(true)['results'] ?? [];
            foreach ($fileUploadData as $result) {
                if (empty($result['text_file_path']) || empty($result['file_type'])) continue;
                $fileType = $result['file_type'];
                $modelClass = match ($fileType) {
                    'pdf' => PDF::class,
                    'docx' => DOCX::class,
                    'pptx' => PPTX::class,
                    'ppt' => PPT::class,
                    default => null,
                };
                if (!$modelClass) continue;
                // Try to get by hash if available, else fallback to path
                $hash = $result['existing']['hash'] ?? $result['hash'] ?? null;
                echo $hash;
                $fileModel = null;
                if ($hash) {
                    $fileModel = $modelClass::where('user_id', $user->id)
                        ->where('hash', $hash)
                        ->latest()
                        ->first();
                }
                // var_dump($fileModel);
                if (!$fileModel) {
                    $fileModel = $modelClass::where('user_id', $user->id)
                        ->where('stored_text_file_path', 'like', '%' . basename($result['text_file_path']) . '%')
                        ->latest()
                        ->first();
                }
                // var_dump($fileModel);
                if ($fileModel) {
                    $results[] = $fileModel;
                }
            }
        }

        // Handle file hashes (fetch existing file models)
        if (!empty($fileHashes)) {
            foreach ($fileHashes as $hash) {
                $fileModel = $fileModelFinder->findByHash($hash);
                if ($fileModel && $fileModel->user_id === $user->id) {
                    $results[] = $fileModel;
                }
            }
        }

        if (empty($results)) {
            return response()->json(['error' => 'No valid files found for processing.'], 422);
        }

        // Create a new Quiz under which all questions will be stored
        $quiz = Quiz::create([
            'user_id' => $user->id,
            'title' => $request->input('title', 'Untitled'),
            'link_id' => bin2hex(random_bytes(8))
        ]);

        $progress = [];
        foreach ($results as $fileModel) {
            $chunks = $chunkService->generateAllChunksForFile($fileModel, 1000);
            if (empty($chunks)) {
                Log::warning("Chunking failed for file: " . $fileModel->stored_text_file_path);
                continue;
            }
            foreach ($chunks as $i => $chunk) {
                $progress[] = [
                    'chunk_id' => $chunk['id'] ?? $chunk->id,
                    'start_position' => $chunk['start_position'] ?? $chunk->start_position,
                    'stop_position' => $chunk['stop_position'] ?? $chunk->stop_position,
                    'questions_generated' => $i === 0,
                ];
            }
            $quiz->chunk_ids = array_map(fn($c) => $c['id'] ?? $c->id, $chunks);
            $quiz->chunk_progress = $progress;
            $quiz->save();
            // Only generate questions for the first chunk if none exist for that chunk
            if (count($chunks) > 0) {
                $firstChunkId = is_array($chunks[0]) ? $chunks[0]['id'] : $chunks[0]->id;
                $firstChunkModel = FileChunkQuestion::find($firstChunkId);
                if ($firstChunkModel) {
                    $hasObjective = ObjectiveQuestion::where('file_chunk_question_id', $firstChunkId)->exists();
                    $hasTheory = TheoryQuestion::where('file_chunk_question_id', $firstChunkId)->exists();
                    if (!$hasObjective) {
                        $chunkService->generateQuestionsForChunkRecord($firstChunkModel, 'objective', true);
                    }
                    if (!$hasTheory) {
                        $chunkService->generateQuestionsForChunkRecord($firstChunkModel, 'theory', true);
                    }
                }
            }
        }
        return response()->json([
            'quiz_id' => $quiz->id,
            'link_id' => $quiz->link_id,
            'chunks_count' => count($quiz->chunk_ids ?? []),
            'first_chunk_index' => 0,
            'chunk_progress' => $progress,
        ]);
    }

    // Get chunking progress for a quiz (for frontend reloads)

    public function chunkProgress(Request $request, $quizId)
    {
        $quiz = Quiz::findOrFail($quizId);
        return response()->json([
            'quiz_id' => $quiz->id,
            'chunk_progress' => $quiz->chunk_progress ?? [],
        ]);
    }

    // Serve the next question (chunk-aware, mode-aware)
    /**
     * Return unanswered questions for a given chunk and mode.
     *
     * @param  FileChunkQuestion  $chunk
     * @param  string  $mode
     * @param  array  $answeredIds
     * @return Collection
     */
    private function getUnansweredQuestions($chunk, $mode, $answeredIds)
    {
        if ($mode === 'objective') {
            $questions = $chunk->objectiveQuestions;
        } else if ($mode === 'theory') {
            $questions = $chunk->theoryQuestions;
        } else if ($mode === 'mixed') {
            $questions = $chunk->objectiveQuestions->merge($chunk->theoryQuestions);
        } else {
            $questions = collect();
        }
        // Filter out questions that have been answered
        return $questions->filter(function ($q) use ($answeredIds) {
            return !in_array($q->id, $answeredIds);
        })->values();
    }

    /**
     * Get an array of question IDs that have been answered for a given draft key.
     *
     * @param  Collection  $drafts
     * @param  string  $answerKey
     * @return array
     */
    private function getAnsweredIds($drafts, $answerKey)
    {
        $answeredIds = [];
        foreach ($drafts as $draft) {
            if ($answerKey == 'objective_answers' || $answerKey == 'theory_answers') {
                $answers = $draft->$answerKey ?? [];
                // Get the question IDs from the draft answers
                $answeredIds = array_merge($answeredIds, array_keys($answers));
            } else if ($answerKey == 'mixed') {
                $objectiveAnswers = $draft->objective_answers ?? [];
                $theoryAnswers = $draft->theory_answers ?? [];
                // Get the question IDs from the draft answers
                $answers = array_merge($objectiveAnswers, $theoryAnswers);
                $answeredIds = array_merge($answeredIds, array_keys($answers));
            }
        }
        return array_unique($answeredIds);
    }

    /**
     * Get the next question for a given session ID and filter.
     *
     * @param  Request  $request
     * @param  int  $sessionId
     * @param  int  $step
     * @param  string|null $filter ('unanswered', 'answered', 'all')
     * @return Response
     */
    public function nextQuestion(Request $request, $sessionId, $step, $filter = 'unanswered')
    {
        $user = $request->user();
        $step = max(1, (int) $step);
        $answerKey = '';

        $session = StudyBuddySession::where('id', $sessionId)
            ->where('user_id', $user->id)
            ->firstOrFail();

        $quiz = Quiz::findOrFail($session->quiz_id);
        $chunkIds = $quiz->chunk_ids ?? [];
        $currentChunkIndex = $session->current_chunk_index ?? 0;
        $currentMode = $session->current_mode ?? 'objective';

        if ($currentMode === 'objective') {
            $answerKey = 'objective_answers';
        } else if ($currentMode === 'theory') {
            $answerKey = 'theory_answers';
        } else if ($currentMode === 'mixed') {
            $answerKey = 'mixed';
        }

        $drafts = QuestionDraft::where('user_id', $user->id)
            ->where('quiz_id', $quiz->id)
            ->get();

        $chunks = FileChunkQuestion::with(['objectiveQuestions', 'theoryQuestions'])
            ->whereIn('id', $chunkIds)
            ->get()
            ->keyBy('id');

        $chunkCount = count($chunkIds);
        $chunkIndex = $currentChunkIndex;

        while ($chunkIndex < $chunkCount) {
            if (!isset($chunkIds[$chunkIndex])) {
                break;
            }
            $chunkId = $chunkIds[$chunkIndex];
            $chunk = $chunks->get($chunkId);
            if (!$chunk) {
                $chunkIndex++;
                continue;
            }

            // Efficiently get question IDs
            $answeredIds = $this->getAnsweredIds($drafts, $answerKey);
            $allQuestions = collect();
            if ($currentMode === 'objective') {
                $allQuestions = $chunk->objectiveQuestions;
            } else if ($currentMode === 'theory') {
                $allQuestions = $chunk->theoryQuestions;
            } else if ($currentMode === 'mixed') {
                $allQuestions = $chunk->objectiveQuestions->merge($chunk->theoryQuestions);
            }

            // Filter questions based on $filter
            if ($filter === 'answered') {
                $filtered = $allQuestions->whereIn('id', $answeredIds)->values();
            } else if ($filter === 'all') {
                $filtered = $allQuestions->values();
            } else { // 'unanswered' or default
                $filtered = $allQuestions->whereNotIn('id', $answeredIds)->values();
            }

            if ($filtered->count() > 0) {
                $nextQuestion = $filtered->get($step - 1); // step is 1-based
                if ($nextQuestion) {
                    if ($chunkIndex !== $currentChunkIndex) {
                        $session->current_chunk_index = $chunkIndex;
                        $session->save();
                    }
                    return response()->json([
                        'question' => $nextQuestion,
                        'chunk_index' => $chunkIndex,
                        'mode' => $currentMode,
                        'progress' => $session->progress ?? [],
                    ], 200);
                }
            }
            $chunkIndex++;
        }
        return response()->json(['message' => 'No more questions.'], 404);
    }

    // Toggle mode (objective/theory)
    public function toggleMode(Request $request, $sessionId)
    {
        $userId = $request->user()->id;
        $session = StudyBuddySession::where('id', $sessionId)
            ->where('user_id', $userId)
            ->firstOrFail();
        $currentMode = $session->current_mode ?? 'objective';
        $newMode = $currentMode === 'objective' ? 'theory' : 'objective';
        $session->current_mode = $newMode;
        $session->save();
        return response()->json([
            'session_id' => $session->id,
            'current_mode' => $newMode,
        ]);
    }

    // Tag question complexity
    public function tagComplexity(Request $request, $sessionId, $questionId)
    {

        $request->validate([
            'complexity' => 'required|integer|in:1,2,3'
        ]);
        $user = $request->user();

        // Ensure session belongs to user
        $session = StudyBuddySession::where('id', $sessionId)
            ->where('user_id', $user->id)
            ->firstOrFail();

        // Find the question (objective or theory)
        $question = ObjectiveQuestion::find($questionId);
        $questionType = null;
        if ($question) {
            $questionType = 'objective';
        } else {
            $question = TheoryQuestion::find($questionId);
            if ($question) {
                $questionType = 'theory';
            }
        }
        if (!$question) {
            return response()->json(['message' => 'Question not found'], 404);
        }

        // Save or update the complexity tag
        $complexity = QuestionComplexity::updateOrCreate(
            [
                'question_id' => $questionId,
                'question_type' => $questionType,
            ],
            [
                'complexity' => $request->input('complexity')
            ]
        );

        return response()->json([
            'message' => 'Complexity tagged successfully',
            'complexity' => $complexity->complexity,
            'question_id' => $questionId,
            'question_type' => $questionType,
            'session_id' => $sessionId,
        ]);
    }

    // Get session progress
    public function progress(Request $request, $sessionId)
    {
        // ...logic to return session progress...
    }

    /**
     * Submit/check an answer for a question in StudyBuddy using StudyBuddyAnswer.
     * Uses session current_mode to determine type.
     *
     * @param Request $request
     * @param int $sessionId
     * @param int $questionId
     * @return \Illuminate\Http\JsonResponse
     */
    public function submitAnswer(Request $request, $sessionId, $questionId)
    {
        $user = $request->user();
        $session = StudyBuddySession::where('id', $sessionId)
            ->where('user_id', $user->id)
            ->firstOrFail();
        $quiz = Quiz::findOrFail($session->quiz_id);
        $answer = $request->input('answer');
        $mode = $session->current_mode;

        // Find the question based on mode
        if ($mode === 'objective') {
            $question = ObjectiveQuestion::find($questionId);
        } else if ($mode === 'theory') {
            $question = TheoryQuestion::find($questionId);
        } else if ($mode === 'mixed') {
            // Try both
            $question = ObjectiveQuestion::find($questionId) ?? TheoryQuestion::find($questionId);
        } else {
            $question = null;
        }
        if (!$question) {
            return response()->json(['message' => 'Question not found.'], 404);
        }

        // Prepare answer record
        $isCorrect = null;
        $similarity = null;
        $verdict = null;
        $aiFeedback = null;
        if ($mode === 'objective' || ($mode === 'mixed' && $question instanceof ObjectiveQuestion)) {
            $isCorrect = ($answer == $question->answer);
            $verdict = $isCorrect ? 'correct' : 'incorrect';
        } else if ($mode === 'theory' || ($mode === 'mixed' && $question instanceof TheoryQuestion)) {
            // Text similarity
            if (is_string($answer) && is_string($question->answer)) {
                similar_text(strip_tags(strtolower($answer)), strip_tags(strtolower($question->answer)), $percent);
                $similarity = round($percent, 2);
            }
            $verdict = $similarity >= 80 ? 'highly similar' : ($similarity >= 50 ? 'partially correct' : 'not similar');
            // AI stub
            // $aiFeedback = app(MetaAIService::class)->checkTheoryAnswer($answer, $question->answer);
        }

        // Save or update StudyBuddyAnswer
        $studyAnswer = StudyBuddyAttempt::updateOrCreate(
            [
                'user_id' => $user->id,
                'session_id' => $session->id,
                'quiz_id' => $quiz->id,
                'question_id' => $questionId,
            ],
            [
                'answer' => $answer,
                'is_correct' => $isCorrect,
                'similarity' => $similarity,
                'mode' => $mode,
            ]
        );

        // Return feedback
        return response()->json([
            'result' => $verdict,
            'is_correct' => $isCorrect,
            'similarity_percent' => $similarity,
            'ai_feedback' => $aiFeedback,
            'correct_answer' => $question->answer,
            'your_answer' => $answer,
            'question_id' => $questionId,
            'type' => $mode,
        ]);
    }
}
