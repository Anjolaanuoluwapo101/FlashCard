<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Http\Request;
use App\Http\Controllers\FileHandler;
use App\Http\Controllers\QuizController;
use App\Services\ChatGPT;
use App\Services\MetaAIService;
use Inertia\Inertia;
use App\Http\Controllers\QuestionDraftController;


ini_set('max_execution_time', 300); // Increase max execution time to 5 minutes

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');


Route::middleware(['auth:sanctum', 'verified'])->group(function () {
    //Get form to upload file
    Route::get('/file/upload', function () {
        return Inertia::render('FileUpload');
    });

    // Handle file upload and processing
    Route::post('/file/upload', [FileHandler::class, 'upload'])
        ->name('file.upload');

    //The form to ask questions about the file
    Route::get('file/questions', function () {
        return Inertia::render('FileQuestions');
    });

    //Get questions from the file
    Route::post('/file/questions', [FileHandler::class, 'getQuestions'])
        ->name('file.getQuestions');

    // New routes for quiz workflow
    Route::get('/file/list', [QuizController::class, 'listUserFiles'])->name('file.list');
    Route::post('/file/generate-chunks', [QuizController::class, 'generateChunks'])->name('file.generateChunks');
    Route::post('/quiz/create', [QuizController::class, 'createQuiz'])->name('quiz.create');
    Route::post('/quiz/{linkId}/questions', [QuizController::class, 'getQuizQuestions'])->name('quiz.getQuestions');

    //For caching answers to questions
    Route::post('/draft/save', [QuestionDraftController::class, 'save']);
    Route::get('/draft/load', [QuestionDraftController::class, 'load']);




    // Route::get('/file/{hash}', [FileHandler::class, 'show'])
    //     ->name('file.show');
    
});



Route::get('/metaai', function () {
    $text = "Nigeria is a country located in West Africa, bordered by Benin, Niger, Chad, and Cameroon. It has a
        diverse geography that ranges from the arid Sahel in the north to the lush rainforests in the south.
        Nigeria is the most populous country in Africa, with over 200 million people.
        The country gained independence from British colonial rule on October 1, 1960. Since then, Nigeria
        has gone through a series of political changes, including periods of military rule and democratic
        governance. Today, it operates as a federal republic with 36 states and the Federal Capital Territory
        in Abuja.
        Nigeria is known for its ethnic diversity, with over 250 ethnic groups. The three largest are the
        Hausa-Fulani in the north, the Yoruba in the southwest, and the Igbo in the southeast. English is the
        official language, but many indigenous languages are also widely spoken.";
    $metaAIService = MetaAIService::getInstance();
    $response = $metaAIService->generateTheoryQuestionsFromText($text);
    echo $response;
});


Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', function () {
        return Inertia::render('dashboard');
    })->name('dashboard');
});


Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');


require __DIR__ . '/settings.php';
require __DIR__ . '/auth.php';
