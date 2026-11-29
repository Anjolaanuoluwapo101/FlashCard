<?php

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

    $this->getJson('/dashboard/data')
        ->assertOk()
        ->assertJsonStructure([
            'modules',
            'in_progress_draft',
            'recent_attempts',
            'weak_areas',
        ]);
});
