<?php

namespace App\Interfaces;

interface ChunkSummarizerInterface
{
    /**
     * Produce a short summary of a text chunk. Implementations must not throw;
     * they fall back to a truncated excerpt so chunking never fails on summarization.
     */
    public function summarize(string $chunk): string;
}
