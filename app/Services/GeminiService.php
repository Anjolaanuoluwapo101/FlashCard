<?php

namespace App\Services;

use App\Exceptions\AiProviderException;
use App\Interfaces\AIServiceInterface;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GeminiService implements AIServiceInterface
{
    private const TIMEOUT_SECONDS = 360;
    private const CACHE_TTL_SECONDS = 86400;

    protected string $apiKey;
    protected string $baseUrl;
    protected string $model;

    public function __construct(?string $apiKey = null)
    {
        $this->apiKey = (string) ($apiKey ?? config('ai.providers.gemini.api_key'));
        $this->baseUrl = rtrim(config('ai.providers.gemini.base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');
        $this->model = config('ai.providers.gemini.model', 'gemini-1.5-flash');

        if (empty($this->apiKey)) {
            throw new \RuntimeException('Gemini API key is not configured');
        }
    }

    public function prompt(string $prompt, array $options = []): string
    {
        try {
            $response = Http::timeout(self::TIMEOUT_SECONDS)
                ->withQueryParameters(['key' => $this->apiKey])
                ->post($this->baseUrl . '/models/' . $this->model . ':generateContent', [
                'contents' => [
                    [
                        'parts' => [
                            [
                                'text' => $prompt,
                            ],
                        ],
                    ],
                ],
                'generationConfig' => [
                    'temperature' => $options['temperature'] ?? 0.7,
                    'maxOutputTokens' => 2048,
                    'topP' => 0.8,
                    'topK' => 40,
                ],
            ]);

            if (!$response->successful()) {
                Log::error('Gemini API error', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);
                throw new AiProviderException('Gemini', $response->status());
            }

            $data = $response->json();
            $candidates = $data['candidates'] ?? [];
            if (empty($candidates)) {
                return '';
            }

            $parts = $candidates[0]['content']['parts'] ?? [];
            if (empty($parts)) {
                return '';
            }

            return $parts[0]['text'] ?? '';
        } catch (\Exception $e) {
            Log::error('Gemini API exception: ' . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Generate from arbitrary Gemini parts (text, inlineData), optionally against a context cache.
     *
     * @param  list<array<string, mixed>>  $parts
     */
    public function generate(array $parts, ?string $cachedContent = null): string
    {
        $body = ['contents' => [['role' => 'user', 'parts' => $parts]]];
        if ($cachedContent) {
            $body['cachedContent'] = $cachedContent;
        }

        $data = $this->post('/models/' . $this->model . ':generateContent', $body);

        return $data['candidates'][0]['content']['parts'][0]['text'] ?? '';
    }

    /**
     * Create a context cache and return its resource name (cachedContents/...).
     *
     * @param  list<array<string, mixed>>  $parts
     */
    public function createCache(array $parts, string $systemInstruction): string
    {
        $data = $this->post('/cachedContents', [
            'model' => 'models/' . $this->model,
            'contents' => [['role' => 'user', 'parts' => $parts]],
            'systemInstruction' => ['parts' => [['text' => $systemInstruction]]],
            'ttl' => self::CACHE_TTL_SECONDS . 's',
        ]);

        if (empty($data['name'])) {
            throw new \RuntimeException('Gemini did not return a cache name');
        }

        return $data['name'];
    }

    /** @return array<string, mixed> */
    private function post(string $path, array $body): array
    {
        $response = Http::timeout(self::TIMEOUT_SECONDS)
            ->withQueryParameters(['key' => $this->apiKey])
            ->post($this->baseUrl . $path, $body);

        if (!$response->successful()) {
            Log::error('Gemini API error', ['status' => $response->status(), 'body' => $response->body()]);
            throw new AiProviderException('Gemini', $response->status());
        }

        return $response->json() ?? [];
    }

    protected function parseTheoryQuestionsMessage(string $message): array
    {
        return QuestionResponseParser::theory($message);
    }

    protected function parseObjectiveQuestionsMessage(string $message): array
    {
        return QuestionResponseParser::objective($message);
    }

    public function generateTheoryQuestionsFromText(string $text): array
    {
        $theoryFormat = "Generate questions from the following text: {$text} and provide them in JSON format with the following structure: [{\"question\": \"Your question here\", \"answer\": \"The answer to the question here\"}, {\"question\": \"Your question here\", \"answer\": \"The answer to the question here\"}]. Make sure to provide AS MANY QUESTIONS WITH THEIR SPECIFIC ANSWERS AS POSSIBLE. If the text is too short, generate questions based on the main ideas or concepts. Return a JSON array of such objects. For multiple choice, \"answer\" must be copied exactly from one of the options. No extra text and no code fences, just the JSON array.";

        $response = $this->prompt($theoryFormat);
        $parsed = $this->parseTheoryQuestionsMessage($response);

        return $parsed;
    }

    public function generateObjectiveQuestionsFromText(string $text): array
    {
        $objectiveFormat = "Generate questions from the following text: {$text}, provide answer to each question along with three other options, one of which is the correct answer. Provide the questions and answers in JSON format with the following structure: {\"question\": \"Your question here\", \"answer\": \"The answer to the question here\", \"options\": [\"Option 1\", \"Option 2\", \"Option 3\", \"Option 4\"]}. Make sure to provide AS MANY QUESTIONS WITH THEIR SPECIFIC ANSWERS AS POSSIBLE. If the text is too short, generate questions based on the main ideas or concepts. Return a JSON array of such objects. For multiple choice, \"answer\" must be copied exactly from one of the options. No extra text and no code fences, just the JSON array.";

        $response = $this->prompt($objectiveFormat);
        $parsed = $this->parseObjectiveQuestionsMessage($response);

        return $parsed;
    }
}
