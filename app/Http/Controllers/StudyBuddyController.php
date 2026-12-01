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
use Illuminate\Support\Str;
use App\Models\StudyBuddyAttempt;
use App\Services\DeepSeekService;


class StudyBuddyController extends Controller
{
    // List all Study Buddy sessions for the user
    public function listSessions(Request $request)
    {
        $userId = $request->user()->id;
        $sessions = StudyBuddySession::with('quiz')
            ->where('user_id', $userId)
            ->latest()
            ->get();
        return response()->json(['sessions' => $sessions]);
    }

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
        $quiz = Quiz::findOrFail($quizId);
        if ($quiz->user_id !== $userId) {
            abort(403, 'You do not have access to this quiz.');
        }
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
        } else {
            // Update mode if provided (resume with potentially different mode)
            $requestedMode = $request->input('current_mode');
            if ($requestedMode && $requestedMode !== $session->current_mode) {
                $session->current_mode = $requestedMode;
                $session->save();
            }
            // Reset to chunk 0 if resuming fresh (or keep current)
            // User can always jump to a different chunk via jumpToSection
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
                $fileModel = $fileModelFinder->findByHash($hash, $user->id);
                if ($fileModel) {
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
            'link_id' => Str::uuid()->toString(),
            'question_format' => 'mixed',
        ]);

        $progress = [];
        $allChunkIds = [];
        foreach ($results as $fileModel) {
            $chunks = $chunkService->generateAllChunksForFile($fileModel, 1000);
            if (empty($chunks)) {
                Log::warning("Chunking failed for file: " . $fileModel->stored_text_file_path);
                continue;
            }
            foreach ($chunks as $i => $chunk) {
                $chunkId = $chunk['id'] ?? $chunk->id;
                $allChunkIds[] = $chunkId;
                
                $isFirstOfFile = ($i === 0);
                $progress[] = [
                    'chunk_id' => $chunkId,
                    'start_position' => $chunk['start_position'] ?? $chunk->start_position,
                    'stop_position' => $chunk['stop_position'] ?? $chunk->stop_position,
                    'questions_generated' => $isFirstOfFile,
                ];

                // Only generate questions for the first chunk of each file if none exist
                if ($isFirstOfFile) {
                    $firstChunkModel = FileChunkQuestion::find($chunkId);
                    if ($firstChunkModel) {
                        $hasObjective = ObjectiveQuestion::where('file_chunk_question_id', $chunkId)->exists();
                        $hasTheory = TheoryQuestion::where('file_chunk_question_id', $chunkId)->exists();
                        if (!$hasObjective) {
                            $chunkService->generateQuestionsForChunkRecord($firstChunkModel, 'objective', true);
                        }
                        if (!$hasTheory) {
                            $chunkService->generateQuestionsForChunkRecord($firstChunkModel, 'theory', true);
                        }
                    }
                }
            }
        }

        // Save all accumulated chunk IDs and progress to the quiz
        $quiz->chunk_ids = $allChunkIds;
        $quiz->chunk_progress = $progress;
        $quiz->save();

        return response()->json([
            'quiz_id' => $quiz->id,
            'link_id' => $quiz->link_id,
            'chunks_count' => count($allChunkIds),
            'first_chunk_index' => 0,
            'chunk_progress' => $progress,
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
     * @param  string|null $filter ('unanswered', 'answered', 'all', 'weak_only')
     * @param  array|null $weakQuestionIds - IDs of questions answered incorrectly in last attempt
     * @return Response
     */
    public function nextQuestion(Request $request, $sessionId, $step, $filter = 'unanswered')
    {
        $user = $request->user();
        $step = max(1, (int) $step);
        $answerKey = '';
        $weakQuestionIds = $request->input('weak_question_ids', []);

        $session = StudyBuddySession::where('id', $sessionId)
            ->where('user_id', $user->id)
            ->firstOrFail();

        $quiz = Quiz::where('id', $session->quiz_id)->firstOrFail();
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

        // Get question IDs answered in this session from StudyBuddyAttempt
        $answeredIds = StudyBuddyAttempt::where('session_id', $sessionId)
            ->pluck('question_id')
            ->toArray();

        $chunks = FileChunkQuestion::with(['objectiveQuestions', 'theoryQuestions'])
            ->whereIn('id', $chunkIds)
            ->get()
            ->keyBy('id');

        $chunkCount = count($chunkIds);
        $chunkIndex = $currentChunkIndex;

        // Collect ALL questions across all chunks with their metadata for ordering
        $allQuestionsWithMeta = [];
        foreach ($chunkIds as $cid) {
            $chunk = $chunks->get($cid);
            if (!$chunk) continue;

            $chunkQuestions = collect();
            if ($currentMode === 'objective') {
                $chunkQuestions = $chunk->objectiveQuestions;
            } else if ($currentMode === 'theory') {
                $chunkQuestions = $chunk->theoryQuestions;
            } else if ($currentMode === 'mixed') {
                $chunkQuestions = $chunk->objectiveQuestions->merge($chunk->theoryQuestions);
            }

            foreach ($chunkQuestions as $q) {
                $isWeak = in_array($q->id, $weakQuestionIds);
                $complexity = QuestionComplexity::where('user_id', $session->user_id)
                    ->where('question_id', $q->id)
                    ->where('question_type', $currentMode === 'mixed' ? ($q instanceof ObjectiveQuestion ? 'objective' : 'theory') : $currentMode)
                    ->value('complexity') ?? 2;

                $allQuestionsWithMeta[] = [
                    'question' => $q,
                    'is_weak' => $isWeak,
                    'complexity' => $complexity,
                ];
            }
        }

        // Filter based on $filter
        $filtered = collect($allQuestionsWithMeta);
        if ($filter === 'weak_only') {
            $filtered = $filtered->where('is_weak', true);
        } else if ($filter === 'answered') {
            $filtered = $filtered->where(fn($item) => in_array($item['question']->id, $answeredIds));
        } else if ($filter === 'all') {
            // keep all
        } else { // 'unanswered' or default
            $filtered = $filtered->where(fn($item) => !in_array($item['question']->id, $answeredIds));
        }

        // Order: weak first, then complexity 1, then everything else (ascending complexity)
        $filtered = $filtered->sortBy([
            ['is_weak', 'desc'],           // weak questions first
            ['complexity', 'asc'],         // complexity 1 before 2 before 3
            ['question.id', 'asc'],        // stable ordering by ID
        ])->values();

        if ($filtered->count() > 0) {
            $nextQuestion = $filtered->get($step - 1); // step is 1-based
            if ($nextQuestion) {
                $q = $nextQuestion['question'];
                // Determine chunk index for this question
                $questionChunkIndex = null;
                foreach ($chunkIds as $index => $cid) {
                    $chk = $chunks->get($cid);
                    if ($chk && ($chk->objectiveQuestions->contains('id', $q->id) || $chk->theoryQuestions->contains('id', $q->id))) {
                        $questionChunkIndex = $index;
                        break;
                    }
                }

                if ($questionChunkIndex !== null && $questionChunkIndex !== $currentChunkIndex) {
                    $session->current_chunk_index = $questionChunkIndex;
                    $session->save();
                }

                return response()->json([
                    'question' => $q,
                    'chunk_index' => $questionChunkIndex ?? $currentChunkIndex,
                    'mode' => $currentMode,
                    'progress' => $session->progress ?? [],
                    'is_weak' => $nextQuestion['is_weak'],
                    'complexity' => $nextQuestion['complexity'],
                ], 200);
            }
        }

        return response()->json(['message' => 'No more questions.'], 404);
    }

    // Toggle mode (objective/theory/mixed)
    public function toggleMode(Request $request, $sessionId)
    {
        $userId = $request->user()->id;
        $session = StudyBuddySession::where('id', $sessionId)
            ->where('user_id', $userId)
            ->firstOrFail();
        
        $currentMode = $session->current_mode ?? 'objective';
        
        // Cycle: objective -> theory -> mixed -> objective
        $newMode = match($currentMode) {
            'objective' => 'theory',
            'theory' => 'mixed',
            default => 'objective'
        };

        $session->current_mode = $newMode;
        $session->save();
        
        return response()->json([
            'session_id' => $session->id,
            'current_mode' => $newMode,
        ]);
    }

    // Jump to a specific section (chunk) of the document
    public function jumpToSection(Request $request, $sessionId)
    {
        $session = StudyBuddySession::where('id', $sessionId)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $request->validate([
            'section_index' => 'required|integer|min:0'
        ]);

        $session->current_chunk_index = $request->input('section_index');
        $session->save();

        return response()->json(['success' => true]);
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

        // Only questions belonging to this session's quiz may be tagged.
        $chunkIds = Quiz::findOrFail($session->quiz_id)->chunk_ids ?? [];
        $question = ObjectiveQuestion::whereIn('file_chunk_question_id', $chunkIds)->find($questionId);
        $questionType = null;
        if ($question) {
            $questionType = 'objective';
        } else {
            $question = TheoryQuestion::whereIn('file_chunk_question_id', $chunkIds)->find($questionId);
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
                'user_id' => $session->user_id,
                'question_id' => $questionId,
                'question_type' => $questionType,
            ],
            [
                'complexity' => $request->input('complexity')
            ]
        );
        app(\App\Services\MasteryProgressService::class)->forgetUser($session->user_id);

        return response()->json([
            'message' => 'Complexity tagged successfully',
            'complexity' => $complexity->complexity,
            'question_id' => $questionId,
            'question_type' => $questionType,
            'session_id' => $sessionId,
        ]);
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

        // Find the question based on mode, restricted to this quiz so ids from other quizzes can't be probed.
        $chunkIds = $quiz->chunk_ids ?? [];
        $objectives = ObjectiveQuestion::whereIn('file_chunk_question_id', $chunkIds);
        $theories = TheoryQuestion::whereIn('file_chunk_question_id', $chunkIds);
        if ($mode === 'objective') {
            $question = $objectives->find($questionId);
        } else if ($mode === 'theory') {
            $question = $theories->find($questionId);
        } else if ($mode === 'mixed') {
            // Try both
            $question = $objectives->find($questionId) ?? $theories->find($questionId);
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
        $actualType = null;

        if ($mode === 'objective' || ($mode === 'mixed' && $question instanceof ObjectiveQuestion)) {
            $actualType = 'objective';
            $isCorrect = ($answer == $question->answer);
            $verdict = $isCorrect ? 'correct' : 'incorrect';
        } else if ($mode === 'theory' || ($mode === 'mixed' && $question instanceof TheoryQuestion)) {
            $actualType = 'theory';
            try {
                $prompt = "You are a helpful tutor grading a theory question.
Question: \"{$question->question}\"
Official Correct Answer: \"{$question->answer}\"
Student's Answer: \"{$answer}\"

Evaluate if the student's answer captures the core meaning of the official answer. 
Respond ONLY with a valid JSON object in this exact format:
{\"is_correct\": true, \"feedback\": \"A short helpful sentence of feedback.\"}";

                $aiResponse = app(DeepSeekService::class)->prompt($prompt);
                $cleanJson = preg_replace('/^```json\s*|\s*```$/', '', trim($aiResponse));
                $result = json_decode($cleanJson, true);

                $isCorrect = $result['is_correct'] ?? false;
                $aiFeedback = $result['feedback'] ?? 'Graded by AI';
                $verdict = $isCorrect ? 'correct' : 'incorrect';
                
                // Keep similarity for data richness
                similar_text(strip_tags(strtolower($answer)), strip_tags(strtolower($question->answer)), $percent);
                $similarity = round($percent, 2);

            } catch (\Exception $e) {
                Log::error("StudyBuddy AI Evaluation Failed: " . $e->getMessage());
                // Fallback to text similarity if AI fails
                if (is_string($answer) && is_string($question->answer)) {
                    similar_text(strip_tags(strtolower($answer)), strip_tags(strtolower($question->answer)), $percent);
                    $similarity = round($percent, 2);
                }
                $isCorrect = ($similarity >= 70);
                $verdict = $isCorrect ? 'highly similar' : 'not similar';
                $aiFeedback = "AI evaluation temporarily unavailable.";
            }
        }

        // Save or update StudyBuddyAnswer - Fix: Include mode in search keys to prevent overwriting same ID of different type
        $studyAnswer = StudyBuddyAttempt::updateOrCreate(
            [
                'user_id' => $user->id,
                'session_id' => $session->id,
                'quiz_id' => $quiz->id,
                'question_id' => $questionId,
                'mode' => $actualType,
            ],
            [
                'answer' => $answer,
                'is_correct' => $isCorrect,
                'similarity' => $similarity,
            ]
        );

        // --- Update question_complexity based on answer correctness ---
        // Correct → increase complexity (toward 3, mastered)
        // Wrong   → decrease complexity (toward 1, struggling)
        $currentComplexity = QuestionComplexity::where('user_id', $session->user_id)
            ->where('question_id', $questionId)
            ->where('question_type', $actualType)
            ->value('complexity') ?? 2;

        if ($isCorrect === true) {
            $newComplexity = min(3, $currentComplexity + 1);
        } else {
            $newComplexity = max(1, $currentComplexity - 1);
        }

        QuestionComplexity::updateOrCreate(
            [
                'user_id' => $session->user_id,
                'question_id' => $questionId,
                'question_type' => $actualType,
            ],
            [
                'complexity' => $newComplexity,
            ]
        );
        app(\App\Services\MasteryProgressService::class)->forgetUser($session->user_id);

        // Return feedback
        return response()->json([
            'result' => $verdict,
            'is_correct' => $isCorrect,
            'similarity' => $similarity,
            'aiFeedback' => $aiFeedback,
            'correct_answer' => $question->answer,
            'your_answer' => $answer,
            'question_id' => $questionId,
            'type' => $actualType,
        ]);
    }
}

