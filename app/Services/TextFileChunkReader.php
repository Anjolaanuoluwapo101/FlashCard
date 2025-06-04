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
     * @return string|null The chunk of text read, or null if end of file reached.
     */
    public function readChunk(Model $model, ?int $chunkSize = null, $startingPos = null): ?string
    {
        $filePath = storage_path('app/private/' . $model->stored_text_file_path);

        if (!file_exists($filePath)) {
            return null;
        }

        $position = $startingPos ?? $model->position ?? 0; // Default to 0 if position is not set
        $handle = fopen($filePath, 'r');
        if (!$handle) {
            throw new \Exception("Unable to open file: {$filePath}");
        }
        // Move the file pointer to the current position
        fseek($handle, $position);
        // Read the chunk of text
        $size = $chunkSize ?? $this->chunkSize;
        $chunk = fread($handle, $size);
        $newPosition = $position + strlen($chunk); // Update position based on the chunk read 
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
