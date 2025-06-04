<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Http\Request;
use App\Http\Controllers\FileHandler;
use App\Http\Controllers\QuizController;
use App\Services\MetaAIService;
use Inertia\Inertia;
use App\Http\Controllers\QuestionDraftController;

ini_set('max_execution_time', 300); // Increase max execution time to 5 minutes

Route::get('/', function () {return Inertia::render('welcome');})->name('home');


Route::middleware(['auth:sanctum', 'verified'])->group(function () {
    // File upload and processing routes
    Route::prefix('file')->group(function () {
        Route::get('/upload', function () {return Inertia::render('FileUpload');});
        Route::post('/upload', [FileHandler::class, 'upload'])->name('file.upload');
        Route::get('/questions', function () {return Inertia::render('FileQuestions');});
        Route::post('/questions', [FileHandler::class, 'getQuestions'])->name('file.getQuestions');
        Route::post('/generate-chunks', [QuizController::class, 'generateChunks'])->name('file.generateChunks');
        Route::get('/list', [QuizController::class, 'listUserFiles'])->name('file.list');
        
        // File list and chunk generation UI
        Route::get('/show', function () {return Inertia::render('FileManipulation');});
    });

    // Quiz related routes
    Route::prefix('quiz')->group(function () {
        Route::get('/attempt/{linkId}', function () {return Inertia::render('QuizAttempt',['linkId' => request()->route('linkId')]);})->name('quiz.index');
        Route::get('/create', function () { return Inertia::render('quiz/QuizCreation');})->name('quiz.form');
        //Get all Quizzes created by the user
        Route::get('/list', [QuizController::class, 'getUserQuizzes'])->name('quiz.list');
        
        Route::post('/create', [QuizController::class, 'createQuiz'])->name('quiz.create');
        Route::post('/{linkId}/questions', [QuizController::class, 'getQuizQuestions'])->name('quiz.getQuestions');
    
    });



    // Draft routes
    Route::prefix('draft')->group(function () {
        Route::post('/save', [QuestionDraftController::class, 'save']);
        Route::get('/load', [QuestionDraftController::class, 'load']);
    });
});


Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', function () {return Inertia::render('dashboard');})->name('dashboard');
});


Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');


require __DIR__ . '/settings.php';
require __DIR__ . '/auth.php';
