<?php

namespace Tests;

use App\Interfaces\AIServiceInterface;
use App\Interfaces\ChunkSummarizerInterface;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Http;
use Tests\Fakes\FakeAIService;
use Tests\Fakes\FakeChunkSummarizer;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Any test that tries a real HTTP call fails loudly instead of silently hitting a provider.
        Http::preventStrayRequests();

        $this->app->bind(AIServiceInterface::class, FakeAIService::class);
        $this->app->bind(ChunkSummarizerInterface::class, FakeChunkSummarizer::class);
    }
}
