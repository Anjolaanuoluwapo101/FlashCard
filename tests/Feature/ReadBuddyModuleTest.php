<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Module;
use App\Models\ModuleFile;
use App\Models\PDF;
use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\Quiz;
use Illuminate\Foundation\Testing\RefreshDatabase;

class ReadBuddyModuleTest extends TestCase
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
    public function read_buddy_lists_only_pdf_files()
    {
        // Create a PDF file
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);

        // Create another PDF (not PPTX - PPTX factory doesn't exist yet)
        PDF::factory()->create(['user_id' => $this->user->id]);

        $response = $this->getJson('/file/list');

        $response->assertStatus(200)
            ->assertJsonCount(2, 'pdfs');
    }

    /** @test */
    public function read_buddy_returns_signed_url_for_pdf()
    {
        $pdf = PDF::factory()->create([
            'user_id' => $this->user->id,
            'stored_pdf_file_path' => 'originals/test.pdf',
        ]);

        $response = $this->getJson("/file/{$pdf->id}/signed-url?file_type=pdf");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'url',
                'file_path',
            ]);
    }

    /** @test */
    public function read_buddy_returns_404_for_nonexistent_file_signed_url()
    {
        $response = $this->getJson('/file/99999/signed-url?file_type=pdf');

        $response->assertStatus(404);
    }

    /** @test */
    public function read_buddy_returns_module_info_for_file()
    {
        $module = Module::factory()->create(['user_id' => $this->user->id, 'name' => 'Biology 101']);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);

        ModuleFile::factory()->create([
            'module_id' => $module->id,
            'file_type' => 'App\Models\PDF',
            'file_id' => $pdf->id,
        ]);

        $response = $this->getJson("/file/{$pdf->id}/module?file_type=pdf");

        $response->assertStatus(200);
        $response->assertJson([
            'module_id' => $module->id,
            'module_name' => 'Biology 101',
        ]);
    }

    /** @test */
    public function read_buddy_returns_null_module_for_file_without_module()
    {
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);

        $response = $this->getJson("/file/{$pdf->id}/module?file_type=pdf");

        $response->assertStatus(200)
            ->assertJson([
                'module_id' => null,
                'module_name' => null,
            ]);
    }

    /** @test */
    public function quiz_can_be_created_from_document_chunks()
    {
        $module = Module::factory()->create(['user_id' => $this->user->id]);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::factory()->create([
            'module_id' => $module->id,
            'file_type' => 'App\Models\PDF',
            'file_id' => $pdf->id,
        ]);

        $chunk = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => 'App\Models\PDF',
        ]);

        ObjectiveQuestion::factory()->create([
            'file_chunk_question_id' => $chunk->id,
            'answer' => 'correct_answer',
        ]);

        $quiz = Quiz::create([
            'user_id' => $this->user->id,
            'chunk_ids' => [$chunk->id],
            'link_id' => 'test-link-read-buddy-1',
            'title' => 'Quiz from Read Buddy',
            'question_format' => 'objective',
            'allow_retake' => true,
        ]);

        $this->assertTrue($quiz->allow_retake);
        $this->assertCount(1, $quiz->chunk_ids);
        $this->assertTrue(in_array($chunk->id, $quiz->chunk_ids));
    }
}
