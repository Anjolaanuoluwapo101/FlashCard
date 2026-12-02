<?php

namespace Tests\Feature;

use App\Jobs\ConvertFileToPdfJob;
use App\Models\DOCX;
use App\Models\PDF;
use App\Models\User;
use App\Services\ChunkQuestionGeneratorService;
use App\Services\DOCXReader;
use App\Services\PDFReader;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\Fakes\FakePDFReader;
use Tests\TestCase;

class FileUploadHardeningTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('s3');
        Storage::fake('local');
        $this->app->bind(PDFReader::class, FakePDFReader::class);
        $this->user = User::factory()->create();
        $this->actingAs($this->user);
    }

    public function test_hash_only_request_is_a_clean_validation_error(): void
    {
        $this->postJson(route('file.upload'), ['file_hashes' => ['abc']])
            ->assertStatus(422)
            ->assertJsonValidationErrors('files');
    }

    public function test_repeat_upload_does_not_move_the_read_position(): void
    {
        $file = UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf');
        $hash = md5($file->getSize() . $file->getMimeType() . md5_file($file->getRealPath()));
        $pdf = PDF::factory()->create(['user_id' => $this->user->id, 'hash' => $hash, 'position' => 0]);
        Storage::disk(config('filesystems.default'))->put($pdf->stored_text_file_path, str_repeat('Some words. ', 400));

        $this->postJson(route('file.upload'), ['files' => [$file]])->assertOk();

        $this->assertSame(0, (int) $pdf->fresh()->position);
    }

    public function test_file_type_comes_from_the_content_not_the_client_extension(): void
    {
        $file = UploadedFile::fake()->create('slides.docx', 10, 'application/pdf');

        $response = $this->postJson(route('file.upload'), ['files' => [$file]])->assertOk();

        $response->assertJsonPath('results.0.file_type', 'pdf');
        $this->assertSame(1, PDF::count());
        $this->assertSame(0, DOCX::count());
    }

    public function test_failed_processing_leaves_nothing_stored_and_hides_the_exception(): void
    {
        $this->app->bind(PDFReader::class, fn () => new class extends PDFReader {
            public function extractText(string $filePath, ?string $disk = null): string
            {
                throw new \RuntimeException('secret parser detail');
            }
        });
        $file = UploadedFile::fake()->create('broken.pdf', 10, 'application/pdf');

        $response = $this->postJson(route('file.upload'), ['files' => [$file]])->assertOk();

        $this->assertStringNotContainsString('secret parser detail', $response->getContent());
        $this->assertSame(0, PDF::count());
        $this->assertSame([], Storage::disk(config('filesystems.default'))->allFiles());
    }

    public function test_office_files_convert_after_the_response_instead_of_blocking_it(): void
    {
        Queue::fake();
        $this->app->bind(DOCXReader::class, fn () => new class extends DOCXReader {
            public function extractText(string $filePath, ?string $disk = 'local'): string
            {
                return 'Extracted docx text.';
            }
        });
        $file = UploadedFile::fake()->create(
            'essay.docx',
            10,
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        );

        $response = $this->postJson(route('file.upload'), ['files' => [$file]])->assertOk();

        $response->assertJsonPath('results.0.pdf_pending', true);
        $docx = DOCX::firstOrFail();
        $this->assertNull($docx->stored_pdf_file_path);
        Queue::assertPushed(ConvertFileToPdfJob::class);
    }

    public function test_signed_url_refuses_to_serve_the_text_file_as_a_pdf(): void
    {
        $docx = DOCX::create([
            'user_id' => $this->user->id,
            'unique_name' => 'a.txt',
            'original_name' => 'a.docx',
            'mime_type' => 'x',
            'size' => 1,
            'hash' => 'h',
            'stored_text_file_path' => 'processed_texts/a.txt',
            'stored_pdf_file_path' => null,
            'position' => 0,
        ]);

        $this->getJson("/file/{$docx->id}/signed-url?file_type=docx")->assertNotFound();
    }

    public function test_signed_url_uses_the_default_disk(): void
    {
        config(['filesystems.default' => 'local']);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);

        $this->getJson("/file/{$pdf->id}/signed-url?file_type=pdf")
            ->assertOk()
            ->assertJsonPath('file_path', $pdf->stored_pdf_file_path);
    }

    public function test_pdf_stream_route_serves_the_owner_and_hides_it_from_others(): void
    {
        config(['filesystems.default' => 'local']);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        Storage::disk('local')->put($pdf->stored_pdf_file_path, '%PDF-1.4 fake');
        $url = route('file.pdf', ['fileId' => $pdf->id, 'file_type' => 'pdf']);

        $this->get($url)->assertOk();

        $this->actingAs(User::factory()->create())->get($url)->assertNotFound();
    }

    public function test_an_existing_chunk_is_reused_when_the_chunk_size_changes(): void
    {
        $disk = config('filesystems.default');
        $file = PDF::factory()->create(['user_id' => $this->user->id]);
        Storage::disk($disk)->put($file->stored_text_file_path, str_repeat('A sentence of text. ', 200));
        $service = app(ChunkQuestionGeneratorService::class);

        $first = $service->findOrCreateChunk($file, 0, 500);
        $again = $service->findOrCreateChunk($file->fresh(), 0, 1500);

        $this->assertSame($first->id, $again->id);
        $this->assertSame(1, $first->newQuery()->count());
    }

    public function test_chunks_belong_to_the_file_owner_even_without_a_request_user(): void
    {
        $disk = config('filesystems.default');
        $file = PDF::factory()->create(['user_id' => $this->user->id]);
        Storage::disk($disk)->put($file->stored_text_file_path, str_repeat('A sentence of text. ', 100));
        $this->app['auth']->forgetGuards();

        $chunk = app(ChunkQuestionGeneratorService::class)->findOrCreateChunk($file, 0, 500);

        $this->assertSame($this->user->id, $chunk->user_id);
    }
}
