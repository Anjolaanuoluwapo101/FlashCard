<?php

use App\Models\PDF;
use App\Models\User;

test('guests are redirected to the login page', function () {
    $this->get('/dashboard')->assertRedirect('/login');
});

test('authenticated users can visit the dashboard', function () {
    $this->actingAs($user = User::factory()->create());

    $this->get('/dashboard')->assertOk();
});

test('authenticated users can fetch dashboard data', function () {
    $user = User::factory()->create();
    $this->actingAs($user);

    PDF::create([
        'user_id' => $user->id,
        'unique_name' => 'abc.pdf',
        'original_name' => 'My Notes.pdf',
        'mime_type' => 'application/pdf',
        'size' => 1024,
        'hash' => 'hash-1',
        'stored_text_file_path' => 'text/abc.txt',
    ]);

    $this->getJson('/dashboard/data')
        ->assertOk()
        ->assertJsonStructure([
            'stats' => [
                'quizzes_created',
                'quizzes_attempted',
                'quizzes_completed',
                'in_progress',
                'total_files',
            ],
            'recent_quizzes',
            'recent_attempts',
            'recent_files',
        ])
        ->assertJsonPath('stats.total_files', 1)
        ->assertJsonPath('recent_files.0.filename', 'My Notes.pdf');
});