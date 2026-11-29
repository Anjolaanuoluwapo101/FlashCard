<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Module;
use Illuminate\Foundation\Testing\RefreshDatabase;

class ModuleTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        $this->actingAs($this->user);
    }

    /** @test */
    public function user_can_list_their_modules()
    {
        Module::factory()->count(3)->create(['user_id' => $this->user->id]);

        $response = $this->getJson(route('module.index'));

        $response->assertStatus(200)
            ->assertJsonCount(3, 'modules');
    }

    /** @test */
    public function user_can_create_a_module()
    {
        $response = $this->postJson(route('module.store'), [
            'name' => 'Biology 101',
            'description' => 'Introduction to biology concepts',
        ]);

        $response->assertStatus(201)
            ->assertJson(['message' => 'Module created successfully'])
            ->assertJson(['module' => [
                'name' => 'Biology 101',
                'description' => 'Introduction to biology concepts',
                'user_id' => $this->user->id,
            ]]);

        $this->assertDatabaseHas('modules', [
            'name' => 'Biology 101',
            'user_id' => $this->user->id,
        ]);
    }

    /** @test */
    public function module_name_is_required()
    {
        $response = $this->postJson(route('module.store'), [
            'name' => '',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    /** @test */
    public function user_can_update_their_module()
    {
        $module = Module::factory()->create(['user_id' => $this->user->id, 'name' => 'Old Name']);

        $response = $this->putJson(route('module.update', ['module' => $module->id]), [
            'name' => 'New Name',
            'description' => 'Updated description',
        ]);

        $response->assertStatus(200)
            ->assertJson(['message' => 'Module updated successfully']);

        $this->assertDatabaseHas('modules', [
            'id' => $module->id,
            'name' => 'New Name',
            'description' => 'Updated description',
        ]);
    }

    /** @test */
    public function user_cannot_update_another_users_module()
    {
        $otherUser = User::factory()->create();
        $module = Module::factory()->create(['user_id' => $otherUser->id]);

        $response = $this->putJson(route('module.update', ['module' => $module->id]), [
            'name' => 'Hacked Name',
        ]);

        $response->assertStatus(403);
    }

    /** @test */
    public function user_can_delete_their_module()
    {
        $module = Module::factory()->create(['user_id' => $this->user->id]);

        $response = $this->deleteJson(route('module.destroy', ['module' => $module->id]));

        $response->assertStatus(200)
            ->assertJson(['message' => 'Module deleted successfully']);

        $this->assertDatabaseMissing('modules', ['id' => $module->id]);
    }

    /** @test */
    public function user_cannot_delete_another_users_module()
    {
        $otherUser = User::factory()->create();
        $module = Module::factory()->create(['user_id' => $otherUser->id]);

        $response = $this->deleteJson(route('module.destroy', ['module' => $module->id]));

        $response->assertStatus(403);
    }
}
