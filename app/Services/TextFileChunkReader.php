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
     * @return string|null The chunk of text read, or null if end of file reached.
     */
    public function readChunk(Model $model): ?string
    {
        $filePath = storage_path('app/private/' . $model->stored_text_file_path);

        if (!file_exists($filePath)) {
            return null;
        }

        $position = $model->position ?? 0;

        $handle = fopen($filePath, 'r');
        if (!$handle) {
            throw new \Exception("Unable to open file: {$filePath}");
        }
        // Move the file pointer to the current position
        fseek($handle, $position);
        // Read the chunk of text
        $chunk = fread($handle, $this->chunkSize);
        // Update the position in the model instance
        // $newPosition = ftell($handle);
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
