<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Http\Request;
use App\Http\Controllers\FileHandler;
use App\Http\Controllers\QuizController;
use Inertia\Inertia;
use App\Http\Controllers\QuestionDraftController;
use App\Http\Controllers\StudyBuddyController;
use App\Http\Controllers\ReadBuddyController;
use App\Models\Quiz;
use App\Http\Controllers\UserAiModelSettingController;
use App\Http\Controllers\AttemptController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ModuleController;
use App\Http\Controllers\MasteryController;


// ini_set('max_execution_time', 300); // Increase max execution time to 5 minutes

Route::get('/', function () {
    // return Inertia::render('welcome');
    // route to login 
    return redirect()->route('login');
})->name('home');


Route::middleware(['auth:sanctum', 'verified'])->group(function () {
    // File upload and processing routes
    Route::prefix('file')->group(function () {
        Route::get('/upload', function () {
            return Inertia::render('FileUpload');
        });
        Route::post('/upload', [FileHandler::class, 'upload'])->name('file.upload');
        Route::get('/questions', function () {
            return Inertia::render('FileQuestions');
        });
        Route::post('/questions', [FileHandler::class, 'getQuestions'])->name('file.getQuestions');
        Route::post('/generate-chunks', [FileHandler::class, 'generateChunks'])->name('file.generateChunks');
        Route::get('/list', [FileHandler::class, 'listUserFiles'])->name('file.list');
        Route::get('/{fileId}/signed-url', [FileHandler::class, 'signedUrl'])->name('file.signedUrl');
        Route::get('/{fileId}/module', [FileHandler::class, 'moduleForFile'])->name('file.module');

        // File list and chunk generation UI
        Route::get('/show', function () {
            return Inertia::render('FileManipulation');
        });
    });

    // Module routes
    Route::prefix('module')->group(function () {
        Route::get('/', [ModuleController::class, 'index'])->name('module.index');
        Route::post('/', [ModuleController::class, 'store'])->name('module.store');
        Route::get('/{module}', [ModuleController::class, 'show'])->name('module.show');
        Route::put('/{module}', [ModuleController::class, 'update'])->name('module.update');
        Route::delete('/{module}', [ModuleController::class, 'destroy'])->name('module.destroy');
        Route::post('/{module}/files', [ModuleController::class, 'addFile'])->name('module.addFile');
        Route::delete('/{module}/files/{moduleFile}', [ModuleController::class, 'removeFile'])->name('module.removeFile');
    });

    // Quiz related routes
    Route::prefix('quiz')->group(function () {
        Route::get('/attempt/{linkId}', function () {
            //Check if all questions are generated for the quiz using the generation_progress field
            $quiz = Quiz::where('link_id', request()->route('linkId'))->firstOrFail();
            if ($quiz->generation_progress) {
                //parse the JSON to check if all questions are generated
                $progress = json_decode($quiz->generation_progress, true);
                //compare the count of generated questions with the total chunk count
                if ($progress['processed']  == $progress['total']) {
                    //All questions are generated, proceed to quiz attempt
                    return Inertia::render('QuizAttempt', ['linkId' => request()->route('linkId')]);
                } else {
                    //Not all questions are generated, redirect to quiz generation progress page
                    //return an inbuilt error message
                    echo "Not all questions are generated yet. Please wait until the generation is complete.";
                    // return redirect()->route('quiz.generationProgress', ['linkId' => request()->route('linkId')]);
                }
            } else {
                echo "Quiz generation progress not found. Please try again later.";
            }
        })->name('quiz.index');
        Route::get('/create', function () {
            return Inertia::render('quiz/QuizCreation');
        })->name('quiz.form');
        //Get all Quizzes created by the user
        Route::get('/list', [QuizController::class, 'getUserQuizzes'])->name('quiz.getAll');
        //Create the quiz
        Route::post('/create', [QuizController::class, 'createQuiz'])->name('quiz.generateQuiz');
        // Generate questions for the quiz based on selected chunks
        Route::get('/generate/questions/{linkId}', [QuizController::class, 'generateAllQuestionsForQuiz'])->name('quiz.generateAllQuestionsForQuiz');
        // Get quiz generation progress by linkId
        Route::get('/generate/progress/{linkId}', [QuizController::class, 'getQuizGenerationProgress'])->name('quiz.generationProgress');

        //Get quiz questions by linkId 
        Route::post('/questions/{linkId}', [QuizController::class, 'getQuizQuestions'])->name('quiz.getQuestions');

        //submit the quiz for the current user. All questions must be attempted.
        Route::post('/submit/{linkId}', [QuizController::class, 'submitQuiz'])->name('quiz.submitQuiz');
        // Route::post('/attempt/{linkId}', [QuizController::class, 'attemptQuiz'])->name('quiz.attempt');
        Route::delete('/delete/{id}', [QuizController::class, 'deleteQuiz'])->name('quiz.delete');
    
        Route::get('/attempts/', [AttemptController::class, 'index'])->name('attempts.index');
        Route::get('/attempts/{id}', [AttemptController::class, 'show'])->name('attempts.show');
        });

    //Study Buddy routes
    Route::prefix('study-buddy')->group(function () {
        // Route for Study Buddy upload (POST for file/hash upload)
        Route::get('/', function () {
            return Inertia::render('StudyBuddy');
        });
        Route::get('/sessions', [StudyBuddyController::class, 'listSessions'])->name('studybuddy.listSessions');
        Route::post('/upload', [StudyBuddyController::class, 'upload'])->name('studybuddy.upload');
        // Start or resume a Study Buddy session for a quiz
        Route::post('/start-session', [StudyBuddyController::class, 'startSession'])->name('studybuddy.startSession');
        // Get the next question for the current session
        Route::get('/next-question/{sessionId}/{step}/{filter?}', [StudyBuddyController::class, 'nextQuestion'])->name('studybuddy.nextQuestion');
        // Toggle mode (objective/theory/mixed) for the session
        Route::post('/toggle-mode/{sessionId}', [StudyBuddyController::class, 'toggleMode'])->name('studybuddy.toggleMode');
        // Jump to a specific section
        Route::post('/jump-section/{sessionId}', [StudyBuddyController::class, 'jumpToSection'])->name('studybuddy.jumpSection');
        // Tag question complexity for the session
        Route::post('/tag-complexity/{sessionId}/{questionId}', [StudyBuddyController::class, 'tagComplexity'])->name('studybuddy.tagComplexity');
        // Submit an answer for a question in the study buddy session
        Route::post('/submit-answer/{sessionId}/{questionId}', [StudyBuddyController::class, 'submitAnswer'])->name('studybuddy.checkAnswer');
    });

    Route::prefix('read-buddy')->group(function () {
        Route::get('/', function () {
            return Inertia::render('ReadBuddy');
        });
        Route::post('/notes', [ReadBuddyController::class, 'storeNote']);
        Route::put('/notes/{note}', [ReadBuddyController::class, 'updateNote']);
        Route::delete('/notes/{note}', [ReadBuddyController::class, 'destroyNote']);
        Route::get('/notes/{pdf_key}', [ReadBuddyController::class, 'loadNotes']);

        Route::post('/drawings', [ReadBuddyController::class, 'storeDrawing']);
        Route::get('/drawings/{pdf_key}', [ReadBuddyController::class, 'loadDrawings']);
    });

    Route::prefix('gen-ai')->group(function () {
        Route::get('/gemini/view', function () {
            return Inertia::render('GeminiDemo');
        });
    });

    // Draft routes
    Route::prefix('draft')->group(function () {
        Route::post('/save', [QuestionDraftController::class, 'save']);
        Route::get('/load', [QuestionDraftController::class, 'load']);
    });

    // AI Model Settings
    Route::prefix('settings')->group(function () {
        Route::post('/ai-model', [UserAiModelSettingController::class, 'update'])->name('settings.ai-model.update');
    });

    // Mastery progress (trend + weak-area heatmap)
    Route::prefix('mastery')->group(function () {
        Route::get('/', function () {
            return Inertia::render('Mastery');
        })->name('mastery.index');
        Route::get('/data', [MasteryController::class, 'data'])->name('mastery.data');
    });


});


Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', function () {
        return Inertia::render('dashboard');
    })->name('dashboard');
    Route::get('/dashboard/data', [DashboardController::class, 'getDashboardData'])->name('dashboard.data');
});


Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');


require __DIR__ . '/settings.php';
require __DIR__ . '/auth.php';
