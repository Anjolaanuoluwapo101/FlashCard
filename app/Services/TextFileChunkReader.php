<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Log;

class TextFileChunkReader
{
    private const DEFAULT_MAX_SIZE = 2800;
    private const DEFAULT_MIN_SIZE = 400;
    // A UTF-8 character is at most 4 bytes, so a cut can leave at most 3 stray bytes.
    private const MAX_PARTIAL_UTF8_BYTES = 3;
    private const DISCARD_BUFFER_BYTES = 8192;

    protected int $chunkSize;
    protected int $minChunkSize;

    public function __construct(?int $chunkSize = null, ?int $minChunkSize = null)
    {
        // Default to chunk_max_size from config, which reads from .env
        $this->chunkSize = $chunkSize ?? (int) config('app.chunk_max_size', self::DEFAULT_MAX_SIZE);
        $this->minChunkSize = $minChunkSize ?? (int) config('app.chunk_min_size', self::DEFAULT_MIN_SIZE);
    }

    /**
     * Reads a chunk of text from the stored text file starting from the current position.
     * Uses semantic chunking to find natural boundaries (paragraphs or sentences).
     * Updates the position in the model instance.
     *
     * @param Model $model The model instance (PDF, PPTX, DOCX, etc.) with stored_text_file_path and position fields.
     * @param int|null $chunkSize Optional chunk size to override the default
     * @param int|null $startingPos Optional starting position
     * @param string|null $disk Optional storage disk (default: the configured default disk)
     * @return string|null The chunk of text read, or null if end of file reached.
     */
    public function readChunk(Model $model, ?int $chunkSize = null, $startingPos = null, ?string $disk = null): ?string
    {
        try {
            $position = (int) ($startingPos ?? $model->position ?? 0);
            $size = $chunkSize ?? $this->chunkSize;

            // Read slightly past the limit so a short tail is absorbed instead of
            // becoming a fragment too small to generate questions from.
            // One extra byte tells "file ended" apart from "window exactly full".
            $window = $size + $this->minChunkSize;
            $text = $this->readBytes($model, $position, $window + 1, $disk);

            if ($text === null || $text === '') {
                Log::warning("TextFileChunkReader: Reached EOF or empty read at position {$position}");
                return null; // End of file reached
            }

            if (strlen($text) <= $window) {
                // Fewer bytes than asked for means the file ended; the overshoot is the absorbed tail.
                $chunk = $text;
            } else {
                $chunk = $this->cutAtBoundary(substr($text, 0, $size));
            }

            $model->position = $position + strlen($chunk);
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

    /**
     * Reads exactly the bytes of an already-recorded chunk. It never re-chunks and
     * never moves the model's position, so regenerating questions sees the same text.
     */
    public function readRange(Model $model, int $start, int $length, ?string $disk = null): ?string
    {
        try {
            $text = $this->readBytes($model, $start, $length, $disk);
        } catch (\Exception $e) {
            Log::error("Error reading range from file: " . $e->getMessage());
            return null;
        }

        if ($text === null || $text === '') {
            return null;
        }

        // Source text can contain bad bytes; keep the AI prompt and any JSON valid.
        return mb_scrub($text, 'UTF-8');
    }

    private function readBytes(Model $model, int $position, int $length, ?string $disk): ?string
    {
        $path = $model->stored_text_file_path;
        $disk = $disk ?? config('filesystems.default', 'local');

        // Files stored before the move to S3 still live on the local disk.
        if (!Storage::disk($disk)->exists($path) && $disk !== 'local' && Storage::disk('local')->exists($path)) {
            $disk = 'local';
        }

        if (!Storage::disk($disk)->exists($path)) {
            Log::error("TextFileChunkReader: File not found at path: {$path} on disk: {$disk}");
            return null;
        }

        $handle = Storage::disk($disk)->readStream($path);
        if (!$handle) {
            throw new \Exception("Unable to open file: {$path} on disk: {$disk}");
        }

        try {
            if (!$this->skipTo($handle, $position)) {
                return null;
            }
            // stream_get_contents keeps reading through the short reads remote streams return.
            $text = stream_get_contents($handle, $length);
        } finally {
            fclose($handle);
        }

        return $text === false ? null : $text;
    }

    /**
     * Remote streams are not always seekable; fall back to reading and discarding
     * so a chunk never silently starts from byte 0.
     *
     * @param resource $handle
     */
    private function skipTo($handle, int $position): bool
    {
        if ($position === 0 || fseek($handle, $position) === 0) {
            return true;
        }

        $remaining = $position;
        while ($remaining > 0) {
            $read = fread($handle, min($remaining, self::DISCARD_BUFFER_BYTES));
            if ($read === false || $read === '') {
                return false;
            }
            $remaining -= strlen($read);
        }

        return true;
    }

    /**
     * Cuts a full window at the best natural boundary: paragraph, then sentence,
     * then a UTF-8-safe hard limit. A boundary that would leave a fragment smaller
     * than the minimum is skipped in favour of the next kind.
     */
    private function cutAtBoundary(string $window): string
    {
        $lastParaUnix = strrpos($window, "\n\n");
        $lastParaWin = strrpos($window, "\r\n\r\n");
        $splitPos = max($lastParaUnix !== false ? $lastParaUnix : -1, $lastParaWin !== false ? $lastParaWin : -1);

        if ($splitPos !== -1) {
            $boundaryLen = ($splitPos === $lastParaWin) ? 4 : 2;
            $end = $splitPos + $boundaryLen;
            if ($end >= $this->minChunkSize) {
                return substr($window, 0, $end);
            }
        }

        $sentenceEnd = -1;
        foreach (['. ', '! ', '? ', ".\n", "!\n", "?\n", ".\r", "!\r", "?\r"] as $punct) {
            $pos = strrpos($window, $punct);
            if ($pos !== false && $pos + strlen($punct) > $sentenceEnd) {
                $sentenceEnd = $pos + strlen($punct);
            }
        }
        if ($sentenceEnd >= $this->minChunkSize) {
            return substr($window, 0, $sentenceEnd);
        }

        return $this->trimPartialCharacter($window);
    }

    private function trimPartialCharacter(string $text): string
    {
        for ($i = 0; $i <= self::MAX_PARTIAL_UTF8_BYTES && $text !== ''; $i++) {
            if (mb_check_encoding($text, 'UTF-8')) {
                return $text;
            }
            $text = substr($text, 0, -1);
        }

        return $text;
    }
}
