<?php

use App\Http\Controllers\ReadBuddyController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum'])->group(function () {
    // ReadBuddyController routes for notes
    Route::post('/readbuddy/notes', [ReadBuddyController::class, 'storeNote']);
    Route::put('/readbuddy/notes/{note}', [ReadBuddyController::class, 'updateNote']);
    Route::delete('/readbuddy/notes/{note}', [ReadBuddyController::class, 'destroyNote']);
    Route::get('/readbuddy/notes/{pdf_key}', [ReadBuddyController::class, 'loadNotes']); // Keep this for loading all notes
});

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');
