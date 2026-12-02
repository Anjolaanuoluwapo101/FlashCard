<?php

namespace App\Services;

use App\Exceptions\AiProviderException;
use App\Interfaces\AIServiceInterface;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ChatGPT implements AIServiceInterface
{
    protected string $apiKey;
    protected string $endpoint;
    protected string $languageModel;
    protected string $systemMessage;

    public function __construct(?string $apiKey = null)
    {
        $this->apiKey = $apiKey ?? config('ai.providers.openai.api_key');
        $this->endpoint = rtrim(config('ai.providers.openai.base_url', 'https://api.openai.com/v1'), '/');
        $this->languageModel = config('ai.providers.openai.model', 'gpt-3.5-turbo');
        $this->systemMessage = config('ai.providers.openai.system_message', 'You are a helpful assistant.');

        if (empty($this->apiKey)) {
            throw new \RuntimeException('OpenAI API key is not configured');
        }
    }

    public function prompt(string $prompt, array $options = []): string
    {
        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $this->apiKey,
                'Content-Type' => 'application/json',
            ])->timeout(360)->post($this->endpoint . '/chat/completions', [
                'model' => $this->languageModel,
                'messages' => [
                    ['role' => 'system', 'content' => $this->systemMessage],
                    ['role' => 'user', 'content' => $prompt],
                ],
                'temperature' => $options['temperature'] ?? 0.7,
            ]);

            if (!$response->successful()) {
                Log::error('OpenAI API error', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);
                throw new AiProviderException('OpenAI', $response->status());
            }

            $data = $response->json();
            return $data['choices'][0]['message']['content'] ?? '';
        } catch (\Exception $e) {
            Log::error('OpenAI API exception: ' . $e->getMessage());
            throw $e;
        }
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
