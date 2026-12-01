<?php

namespace App\Services;

use App\Interfaces\ChunkSummarizerInterface;
use Illuminate\Support\Facades\Log;

class TransformersChunkSummarizer implements ChunkSummarizerInterface
{
    private const MODEL = 'Xenova/distilbart-cnn-6-6';
    private const FALLBACK_EXCERPT_LENGTH = 200;

    public function summarize(string $chunk): string
    {
        try {
            \Codewithkyrian\Transformers\Transformers::setup()
                ->setCacheDir(storage_path('app/models/transformers'));

            $summarizer = \Codewithkyrian\Transformers\Pipelines\pipeline('summarization', self::MODEL);

            $result = $summarizer($chunk, [
                'max_new_tokens' => 150,
                'min_new_tokens' => 50,
                'do_sample' => false,
                'repetition_penalty' => 1.2,
            ]);

            if (isset($result[0]['summary_text'])) {
                return $result[0]['summary_text'];
            }
        } catch (\Throwable $e) {
            Log::error('Error generating summary for chunk: ' . $e->getMessage());
        }

        return substr($chunk, 0, self::FALLBACK_EXCERPT_LENGTH) . '...';
    }
}
