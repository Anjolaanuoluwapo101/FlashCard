<?php

it('returns a redirect to login for unauthenticated users', function () {
    $response = $this->get('/');

    $response->assertStatus(302);
    $response->assertRedirect('/login');
});
