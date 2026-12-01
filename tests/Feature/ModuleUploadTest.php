<?php

namespace Tests\Feature;

use App\Models\Module;
use App\Models\ModuleFile;
use App\Models\PDF;
use App\Models\User;
use App\Services\PDFReader;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Fakes\FakePDFReader;
use Tests\TestCase;

class ModuleUploadTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('s3');
        $this->app->bind(PDFReader::class, FakePDFReader::class);
        $this->user = User::factory()->create();
        $this->actingAs($this->user);
    }

    /** A PDF the user already owns, so the upload takes the dedupe path and needs no PDF parsing. */
    private function knownPdf(UploadedFile $file): PDF
    {
        $hash = md5($file->getSize() . $file->getMimeType() . md5_file($file->getRealPath()));

        return PDF::factory()->create(['user_id' => $this->user->id, 'hash' => $hash]);
    }

    public function test_upload_with_module_id_links_the_file_to_the_module(): void
    {
        $module = Module::create(['user_id' => $this->user->id, 'name' => 'Biology']);
        $file = UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf');
        $pdf = $this->knownPdf($file);

        $this->postJson(route('file.upload'), ['files' => [$file], 'module_id' => $module->id])->assertOk();

        $this->assertDatabaseHas('module_files', [
            'module_id' => $module->id,
            'file_type' => 'pdf',
            'file_id' => $pdf->id,
        ]);
    }

    public function test_repeat_upload_does_not_duplicate_the_module_link(): void
    {
        $module = Module::create(['user_id' => $this->user->id, 'name' => 'Biology']);
        $file = UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf');
        $this->knownPdf($file);

        $this->postJson(route('file.upload'), ['files' => [$file], 'module_id' => $module->id]);
        $this->postJson(route('file.upload'), ['files' => [$file], 'module_id' => $module->id]);

        $this->assertSame(1, ModuleFile::where('module_id', $module->id)->count());
    }

    public function test_upload_to_another_users_module_is_rejected(): void
    {
        $foreign = Module::create(['user_id' => User::factory()->create()->id, 'name' => 'Theirs']);
        $file = UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf');
        $this->knownPdf($file);

        $this->postJson(route('file.upload'), ['files' => [$file], 'module_id' => $foreign->id])->assertForbidden();

        $this->assertSame(0, ModuleFile::count());
    }

    public function test_new_upload_with_module_id_creates_the_file_and_links_it(): void
    {
        $module = Module::create(['user_id' => $this->user->id, 'name' => 'Biology']);
        $file = UploadedFile::fake()->create('fresh.pdf', 10, 'application/pdf');

        $this->postJson(route('file.upload'), ['files' => [$file], 'module_id' => $module->id])->assertOk();

        $pdf = PDF::where('user_id', $this->user->id)->firstOrFail();
        $this->assertDatabaseHas('module_files', [
            'module_id' => $module->id,
            'file_type' => 'pdf',
            'file_id' => $pdf->id,
        ]);
    }

    public function test_module_for_file_finds_the_module_and_404s_without_one(): void
    {
        $module = Module::create(['user_id' => $this->user->id, 'name' => 'Biology']);
        $linked = PDF::factory()->create(['user_id' => $this->user->id]);
        $loose = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::create(['module_id' => $module->id, 'file_type' => 'pdf', 'file_id' => $linked->id]);

        $this->getJson(route('file.module', $linked->id) . '?file_type=PDF')
            ->assertOk()
            ->assertJsonPath('module_id', $module->id);
        $this->getJson(route('file.module', $loose->id) . '?file_type=PDF')->assertNotFound();
    }
}
