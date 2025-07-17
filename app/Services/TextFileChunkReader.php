<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;
use Illuminate\Database\Eloquent\Model;

class TextFileChunkReader
{
    protected int $chunkSize;

    public function __construct(int $chunkSize = 1000)
    {
        $this->chunkSize = $chunkSize;
    }

    /**
     * Reads a chunk of text from the stored text file starting from the current position.
     * Updates the position in the model instance.
     *
     * @param Model $model The model instance (PDF, PPTX, DOCX, etc.) with stored_text_file_path and position fields.
     * @param int|null $chunkSize Optional chunk size to override the default
     * @param int|null $startingPos Optional starting positionF
     * @param string|null $disk Optional storage disk (default: 'private')
     * @return string|null The chunk of text read, or null if end of file reached.
     */
    public function readChunk(Model $model, ?int $chunkSize = null, $startingPos = null, ?string $disk = 'local'): ?string
    {
        $path = $model->stored_text_file_path;
        $disk = $disk ?? 'local';
        if (!Storage::disk($disk)->exists($path)) {
            return null;
        }
        $position = $startingPos ?? $model->position ?? 0; // Default to 0 if position is not set
        $size = $chunkSize ?? $this->chunkSize;
        $handle = Storage::disk($disk)->readStream($path);
        if (!$handle) {
            throw new \Exception("Unable to open file: {$path} on disk: {$disk}");
        }
        // Move the file pointer to the current position
        fseek($handle, $position);
        // Read the chunk of text
        $chunk = fread($handle, $size);
        $newPosition = $position + strlen($chunk);
        fclose($handle);
        if ($chunk === false || $chunk === '') {
            return null; // End of file reached
        }
        // Update the model's position
        $model->position = $newPosition;
        $model->save();
        return $chunk;
    }
}
