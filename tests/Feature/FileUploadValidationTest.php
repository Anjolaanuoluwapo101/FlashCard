<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Module;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class FileUploadValidationTest extends TestCase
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
    public function user_can_upload_valid_pdf_files()
    {
        Storage::fake('s3');

        $module = Module::factory()->create(['user_id' => $this->user->id]);

        $response = $this->postJson(route('file.upload'), [
            'files' => [
                UploadedFile::fake()->create('document.pdf', 1000),
                UploadedFile::fake()->create('notes.pdf', 2000),
            ],
            'module_id' => $module->id,
        ]);

        $response->assertStatus(200);
    }

    /** @test */
    public function user_cannot_upload_more_than_two_files()
    {
        Storage::fake('s3');

        $module = Module::factory()->create(['user_id' => $this->user->id]);

        $response = $this->postJson(route('file.upload'), [
            'files' => [
                UploadedFile::fake()->create('file1.pdf', 1000),
                UploadedFile::fake()->create('file2.pdf', 1000),
                UploadedFile::fake()->create('file3.pdf', 1000),
            ],
            'module_id' => $module->id,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['files']);
    }

    /** @test */
    public function user_cannot_upload_file_larger_than_5mb()
    {
        Storage::fake('s3');

        $module = Module::factory()->create(['user_id' => $this->user->id]);

        // 6MB file (exceeds 5MB limit)
        $response = $this->postJson(route('file.upload'), [
            'files' => [
                UploadedFile::fake()->create('large.pdf', 6 * 1024 * 1024),
            ],
            'module_id' => $module->id,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['files.0']);
    }

    /** @test */
    public function user_cannot_upload_ppt_files()
    {
        Storage::fake('s3');

        $module = Module::factory()->create(['user_id' => $this->user->id]);

        $response = $this->postJson(route('file.upload'), [
            'files' => [
                UploadedFile::fake()->create('presentation.ppt', 1000),
            ],
            'module_id' => $module->id,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['files.0']);
    }

    /** @test */
    public function user_cannot_upload_doc_files()
    {
        Storage::fake('s3');

        $module = Module::factory()->create(['user_id' => $this->user->id]);

        $response = $this->postJson(route('file.upload'), [
            'files' => [
                UploadedFile::fake()->create('document.doc', 1000),
            ],
            'module_id' => $module->id,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['files.0']);
    }

    /** @test */
    public function user_can_upload_pptx_and_docx_files()
    {
        Storage::fake('s3');

        $module = Module::factory()->create(['user_id' => $this->user->id]);

        $response = $this->postJson(route('file.upload'), [
            'files' => [
                UploadedFile::fake()->create('slides.pptx', 1000),
                UploadedFile::fake()->create('paper.docx', 1000),
            ],
            'module_id' => $module->id,
        ]);

        $response->assertStatus(200);
    }

    /** @test */
    public function files_must_be_assigned_to_valid_module()
    {
        Storage::fake('s3');

        $response = $this->postJson(route('file.upload'), [
            'files' => [
                UploadedFile::fake()->create('document.pdf', 1000),
            ],
            'module_id' => 99999, // non-existent module
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['module_id']);
    }

    /** @test */
    public function user_can_upload_without_module()
    {
        Storage::fake('s3');

        $response = $this->postJson(route('file.upload'), [
            'files' => [
                UploadedFile::fake()->create('document.pdf', 1000),
            ],
        ]);

        $response->assertStatus(200);
    }
}
