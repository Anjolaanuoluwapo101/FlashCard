<?php

use App\Http\Controllers\ReadBuddyController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum'])->group(function () {
    // Save notes for a PDF (POST)
    Route::post('/readbuddy/notes', [ReadBuddyController::class, 'saveNotes']);
    // Load notes for a PDF (GET)
    Route::get('/readbuddy/notes/{pdf_key}', [ReadBuddyController::class, 'loadNotes']);
});

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');
