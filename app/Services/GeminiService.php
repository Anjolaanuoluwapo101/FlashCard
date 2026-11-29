<?php

namespace App\Services;

use App\Interfaces\AIServiceInterface;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GeminiService implements AIServiceInterface
{
    protected string $apiKey;
    protected string $baseUrl;
    protected string $model;

    public function __construct(?string $apiKey = null)
    {
        $this->apiKey = $apiKey ?? config('ai.providers.gemini.api_key');
        $this->baseUrl = rtrim(config('ai.providers.gemini.base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');
        $this->model = config('ai.providers.gemini.model', 'gemini-1.5-flash');

        if (empty($this->apiKey)) {
            throw new \RuntimeException('Gemini API key is not configured');
        }
    }

    public function prompt(string $prompt): string
    {
        try {
            $response = Http::post($this->baseUrl . '/models/' . $this->model . ':generateContent', [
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
                    'temperature' => 0.7,
                    'maxOutputTokens' => 2048,
                    'topP' => 0.8,
                    'topK' => 40,
                ],
            ], [
                'query' => ['key' => $this->apiKey],
            ])->timeout(360);

            if (!$response->successful()) {
                Log::error('Gemini API error', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);
                throw new \RuntimeException('Gemini API request failed: ' . $response->body());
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

    protected function parseTheoryQuestionsMessage(string $message): array
    {
        $json = json_decode($message, true);
        if ($json !== null) {
            return $json;
        }

        $pattern = '/\}\s*\{/';
        $fixed = preg_replace($pattern, '},{', trim($message));
        $fixed = "[{$fixed}]";
        $json = json_decode($fixed, true);

        if ($json !== null) {
            return $json;
        }

        return [];
    }

    protected function parseObjectiveQuestionsMessage(string $message): array
    {
        $json = json_decode($message, true);
        if ($json !== null) {
            return $json;
        }

        $pattern = '/\}\s*\{/';
        $fixed = preg_replace($pattern, '},{', trim($message));
        $fixed = "[{$fixed}]";
        $json = json_decode($fixed, true);

        if ($json !== null) {
            return $json;
        }

        return [];
    }

    public function generateTheoryQuestionsFromText(string $text): array
    {
        $theoryFormat = "Generate questions from the following text: {$text} and provide them in JSON format with the following structure: {{\"question\": \"Your question here\", \"answer\": \"The answer to the question here\"}, {\"question\": \"Your question here\", \"answer\": \"The answer to the question here\"}}. Make sure to provide AS MANY QUESTIONS WITH THEIR SPECIFIC ANSWERS AS POSSIBLE. If the text is too short, generate questions based on the main ideas or concepts. No extra text should be included in the response, just the JSON structure.";

        $response = $this->prompt($theoryFormat);
        $parsed = $this->parseTheoryQuestionsMessage($response);

        return $parsed;
    }

    public function generateObjectiveQuestionsFromText(string $text): array
    {
        $objectiveFormat = "Generate questions from the following text: {$text}, provide answer to each question along with three other options, one of which is the correct answer. Provide the questions and answers in JSON format with the following structure: {\"question\": \"Your question here\", \"answer\": \"The answer to the question here\", \"options\": [\"Option 1\", \"Option 2\", \"Option 3\", \"Option 4\"]}. Make sure to provide AS MANY QUESTIONS WITH THEIR SPECIFIC ANSWERS AS POSSIBLE. If the text is too short, generate questions based on the main ideas or concepts. No extra text should be included in the response, just the JSON structure.";

        $response = $this->prompt($objectiveFormat);
        $parsed = $this->parseObjectiveQuestionsMessage($response);

        return $parsed;
    }
}
