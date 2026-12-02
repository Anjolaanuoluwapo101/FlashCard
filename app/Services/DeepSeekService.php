<?php

namespace App\Services;

use App\Exceptions\AiProviderException;
use App\Interfaces\AIServiceInterface;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class DeepSeekService implements AIServiceInterface
{
    protected string $apiKey;
    protected string $baseUrl;
    protected string $model;

    public function __construct(?string $apiKey = null)
    {
        $this->apiKey = $apiKey ?? config('ai.providers.deepseek.api_key');
        $this->baseUrl = rtrim(config('ai.providers.deepseek.base_url', 'https://api.deepseek.com/v1'), '/');
        $this->model = config('ai.providers.deepseek.model', 'deepseek-chat');

        if (empty($this->apiKey)) {
            throw new \RuntimeException('DeepSeek API key is not configured');
        }
    }

    public function prompt(string $prompt, array $options = []): string
    {
        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $this->apiKey,
                'Content-Type' => 'application/json',
            ])->timeout(360)->post($this->baseUrl . '/chat/completions', [
                'model' => $this->model,
                'messages' => [
                    [
                        'role' => 'user',
                        'content' => $prompt,
                    ],
                ],
                'temperature' => $options['temperature'] ?? 0.7,
            ]);

            if (!$response->successful()) {
                Log::error('DeepSeek API error', [
                    'status' => $response->status(),
                ]);
                throw new AiProviderException('DeepSeek', $response->status());
            }

            $data = $response->json();
            return $data['choices'][0]['message']['content'] ?? '';
        } catch (\Exception $e) {
            Log::error('DeepSeek API exception: ' . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Attempts to parse the DeepSeek message string for theory questions into a valid JSON array.
     * If the message is not valid JSON, tries to wrap objects in an array and fix formatting.
     */
    protected function parseTheoryQuestionsMessage(string $message): array
    {
        return QuestionResponseParser::theory($message);
    }

    public function generateTheoryQuestionsFromText(string $text): array
    {
        $theoryFormat = "Generate questions from the following text: {$text} and provide them in JSON format with the following structure: [{\"question\": \"Your question here\", \"answer\": \"The answer to the question here\"}, {\"question\": \"Your question here\", \"answer\": \"The answer to the question here\"}]. Make sure to provide AS MANY QUESTIONS WITH THEIR SPECIFIC ANSWERS AS POSSIBLE. If the text is too short, generate questions based on the main ideas or concepts. Return a JSON array of such objects. For multiple choice, \"answer\" must be copied exactly from one of the options. No extra text and no code fences, just the JSON array.";

        $response = $this->prompt($theoryFormat);
        $parsed = $this->parseTheoryQuestionsMessage($response);

        return $parsed;
    }

    /**
     * Attempts to parse the DeepSeek message string into a valid JSON array.
     * If the message is not valid JSON, tries to wrap objects in an array and fix formatting.
     */
    protected function parseObjectiveQuestionsMessage(string $message): array
    {
        return QuestionResponseParser::objective($message);
    }

    public function generateObjectiveQuestionsFromText(string $text): array
    {
        $objectiveFormat = "Generate questions from the following text: {$text}, provide answer to each question along with three other options, one of which is the correct answer. Provide the questions and answers in JSON format with the following structure: {\"question\": \"Your question here\", \"answer\": \"The answer to the question here\", \"options\": [\"Option 1\", \"Option 2\", \"Option 3\", \"Option 4\"]}. Make sure to provide AS MANY QUESTIONS WITH THEIR SPECIFIC ANSWERS AS POSSIBLE. If the text is too short, generate questions based on the main ideas or concepts. Return a JSON array of such objects. For multiple choice, \"answer\" must be copied exactly from one of the options. No extra text and no code fences, just the JSON array.";

        $response = $this->prompt($objectiveFormat);
        $parsed = $this->parseObjectiveQuestionsMessage($response);

        return $parsed;
    }
}
