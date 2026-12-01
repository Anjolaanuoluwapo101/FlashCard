<?php

namespace Tests\Fakes;

use App\Interfaces\ChunkSummarizerInterface;

/**
 * Skips the local ML summarizer so tests do not download or run a model.
 */
class FakeChunkSummarizer implements ChunkSummarizerInterface
{
    private const EXCERPT_LENGTH = 50;

    public function summarize(string $chunk): string
    {
        return substr($chunk, 0, self::EXCERPT_LENGTH);
    }
}
