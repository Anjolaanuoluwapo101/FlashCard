<?php

namespace App\Jobs;

use App\Services\FileConversionService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

/**
 * Converts an uploaded Office file to PDF for the Read Buddy viewer.
 * Conversion can take minutes, so it runs after the upload response instead of holding it open.
 * Text extraction already happened, so a failed conversion only means there is no reading view.
 */
class ConvertFileToPdfJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $timeout = 300;
    public int $tries = 1;

    /** @param class-string<\Illuminate\Database\Eloquent\Model> $modelClass */
    public function __construct(
        public string $modelClass,
        public int $recordId,
        public string $originalPath,
    ) {}

    public function handle(FileConversionService $conversion): void
    {
        $record = $this->modelClass::find($this->recordId);

        try {
            if ($record) {
                $pdfPath = $conversion->convertStoredToPdf($this->originalPath, $record->original_name);
                if ($pdfPath) {
                    $record->update(['stored_pdf_file_path' => $pdfPath]);
                }
            }
        } catch (\Throwable $e) {
            Log::error('Office to PDF conversion job failed', ['record' => $this->recordId, 'error' => $e->getMessage()]);
        } finally {
            // The original is only an input to conversion; keeping it would orphan it.
            try {
                Storage::delete($this->originalPath);
            } catch (\Throwable $e) {
                Log::warning('Could not remove the converted original', ['path' => $this->originalPath, 'error' => $e->getMessage()]);
            }
        }
    }
}
