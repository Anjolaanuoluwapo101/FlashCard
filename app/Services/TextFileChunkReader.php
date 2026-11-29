<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Log;

class TextFileChunkReader
{
    protected int $chunkSize;

    public function __construct(?int $chunkSize = null)
    {
        // Default to chunk_max_size from config, which reads from .env
        $this->chunkSize = $chunkSize ?? (int) config('app.chunk_max_size', 2800);
    }

    /**
     * Reads a chunk of text from the stored text file starting from the current position.
     * Uses semantic chunking to find natural boundaries (paragraphs or sentences).
     * Updates the position in the model instance.
     *
     * @param Model $model The model instance (PDF, PPTX, DOCX, etc.) with stored_text_file_path and position fields.
     * @param int|null $chunkSize Optional chunk size to override the default
     * @param int|null $startingPos Optional starting position
     * @param string|null $disk Optional storage disk (default: 'private')
     * @return string|null The chunk of text read, or null if end of file reached.
     */
    public function readChunk(Model $model, ?int $chunkSize = null, $startingPos = null, ?string $disk = null): ?string
    {
        try {
            $path = $model->stored_text_file_path;
            $disk = $disk ?? config('filesystems.default', 'local');

            if (!Storage::disk($disk)->exists($path)) {
                Log::error("TextFileChunkReader: File not found at path: {$path} on disk: {$disk}");
                return null;
            }

            $position = $startingPos ?? $model->position ?? 0;
            $size = $chunkSize ?? $this->chunkSize;

            Log::info("TextFileChunkReader: Reading chunk from {$path}", [
                'position' => $position,
                'target_size' => $size,
                'disk' => $disk
            ]);

            $handle = Storage::disk($disk)->readStream($path);
            if (!$handle) {
                throw new \Exception("Unable to open file: {$path} on disk: {$disk}");
            }

            // Move the file pointer to the current position
            fseek($handle, $position);

            // Read up to the maximum chunk size
            $text = fread($handle, $size);

            if ($text === false || $text === '') {
                Log::warning("TextFileChunkReader: Reached EOF or empty read at position {$position}");
                fclose($handle);
                return null; // End of file reached
            }

            Log::debug("TextFileChunkReader: Raw text read length: " . strlen($text));

            // If we reached the end of the file and read less than $size, we don't need to find a boundary
            if (strlen($text) < $size && feof($handle)) {
                $chunk = $text;
                Log::info("TextFileChunkReader: Reached EOF, returning full remaining text.");
            } else {
                // Semantic Chunking: Look for the LAST paragraph boundary within the read text
                $lastParaUnix = strrpos($text, "\n\n");
                $lastParaWin = strrpos($text, "\r\n\r\n");

                $splitPos = max($lastParaUnix !== false ? $lastParaUnix : -1, $lastParaWin !== false ? $lastParaWin : -1);

                if ($splitPos !== -1) {
                    // Paragraph boundary found
                    $boundaryLen = ($splitPos === $lastParaWin) ? 4 : 2;
                    $chunk = substr($text, 0, $splitPos + $boundaryLen);
                    Log::info("TextFileChunkReader: Found paragraph boundary at offset {$splitPos}");
                } else {
                    // No paragraph boundary found, fallback to the LAST sentence boundary
                    $sentencePos = -1;
                    $punctuationLen = 0;

                    $punctuations = ['. ', '! ', '? ', ".\n", "!\n", "?\n", ".\r", "!\r", "?\r"];
                    foreach ($punctuations as $punct) {
                        $pos = strrpos($text, $punct);
                        if ($pos !== false && $pos > $sentencePos) {
                            $sentencePos = $pos;
                            $punctuationLen = strlen($punct);
                        }
                    }

                    if ($sentencePos !== -1) {
                        $chunk = substr($text, 0, $sentencePos + $punctuationLen);
                        Log::info("TextFileChunkReader: Found sentence boundary at offset {$sentencePos}");
                    } else {
                        // No sentence boundary found, just use the hard limit
                        $chunk = $text;
                        Log::warning("TextFileChunkReader: No boundaries found, using hard limit.");
                    }
                }
            }

            $newPosition = $position + strlen($chunk);
            fclose($handle);

            Log::info("TextFileChunkReader: Chunk produced", [
                'chunk_length' => strlen($chunk),
                'new_position' => $newPosition
            ]);

            // Update the model's position
            $model->position = $newPosition;
            $model->save();

            return $chunk;
        } catch (\Exception $e) {
            // Log the error and return null to indicate failure
            Log::error("Error reading chunk from file: " . $e->getMessage(), [
                'exception' => $e
            ]);
            return null;
        }
    }
}
