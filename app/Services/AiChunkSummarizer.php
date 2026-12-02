<?php

namespace App\Services;

use App\Interfaces\AIServiceInterface;
use App\Interfaces\ChunkSummarizerInterface;
use Illuminate\Support\Facades\Log;

class AiChunkSummarizer implements ChunkSummarizerInterface
{
    private const MAX_INPUT_CHARS = 3000;
    private const MAX_SUMMARY_CHARS = 400;
    private const EXCERPT_CHARS = 200;

    // Once the provider fails, every remaining chunk would wait out the same
    // timeout, so stop asking for the rest of this instance's life.
    private bool $providerUnavailable = false;

    public function __construct(private readonly AIServiceInterface $ai)
    {
    }

    public function summarize(string $chunk): string
    {
        $clean = mb_scrub($chunk, 'UTF-8');

        if (!$this->providerUnavailable) {
            try {
                $reply = trim($this->ai->prompt(
                    "Summarize the following text in one or two plain sentences. "
                    . "Reply with the summary only, no preamble.\n\n"
                    . mb_substr($clean, 0, self::MAX_INPUT_CHARS)
                ));
                if ($reply !== '') {
                    return $this->truncate($reply, self::MAX_SUMMARY_CHARS);
                }
            } catch (\Throwable $e) {
                $this->providerUnavailable = true;
                Log::warning('Chunk summary unavailable, using excerpts: ' . $e->getMessage());
            }
        }

        return $this->truncate(trim($clean), self::EXCERPT_CHARS);
    }

    private function truncate(string $text, int $limit): string
    {
        if (mb_strlen($text) <= $limit) {
            return $text;
        }

        $cut = mb_substr($text, 0, $limit);
        $lastSpace = mb_strrpos($cut, ' ');
        if ($lastSpace !== false && $lastSpace > $limit / 2) {
            $cut = mb_substr($cut, 0, $lastSpace);
        }

        return rtrim($cut, " \t\n\r,;:") . '...';
    }
}
