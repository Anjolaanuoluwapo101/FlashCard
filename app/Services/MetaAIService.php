<?php

namespace App\Services;

use App\Interfaces\AIServiceInterface;
use AdaiasMagdiel\MetaAI\Client;

class MetaAIService implements AIServiceInterface
{
    protected Client $client;

    public function __construct()
    {
        $this->client = new Client();
    }

    // The Meta client exposes no sampling controls, so options are accepted and ignored.
    public function prompt(string $prompt, array $options = []): string
    {
        $response = $this->client->prompt($prompt);
        return $response->message;
    }

    /**
     * Attempts to parse the MetaAI message string for theory questions into a valid JSON array.
     * If the message is not valid JSON, tries to wrap objects in an array and fix formatting.
     */
    protected function parseTheoryQuestionsMessage(string $message): array
    {
        return QuestionResponseParser::theory($message);
    }

    public function generateTheoryQuestionsFromText(string $text): array
    {
        $theoryFormat = "Generate questions from the following text: {$text} and provide them in JSON format with the following structure: [{\"question\": \"Your question here\", \"answer\": \"The answer to the question here\"}, {\"question\": \"Your question here\", \"answer\": \"The answer to the question here\"}] .Make sure to provide AS MUCH QUESTIONS WITH THEIR SPECIFIC ANSWERS AS POSSIBLE. If the text is too short, generate questions based on the main ideas or concepts. Return a JSON array of such objects. For multiple choice, \"answer\" must be copied exactly from one of the options. No extra text and no code fences, just the JSON array.";
        $prompt = substr(json_encode($theoryFormat, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 1, -1);
        // $prompt = 'Hello Sir';
        $response = $this->client->prompt($prompt);
        $parsed = $this->parseTheoryQuestionsMessage($response->message);
        return $parsed;
    }

    /**
     * Attempts to parse the MetaAI message string into a valid JSON array.
     * If the message is not valid JSON, tries to wrap objects in an array and fix formatting.
     */
    protected function parseObjectiveQuestionsMessage(string $message): array
    {
        return QuestionResponseParser::objective($message);
    }

    public function generateObjectiveQuestionsFromText(string $text): array
    {
        $objectiveFormat = "Generate questions from the following text: {$text} , provide answer to each question along with three other options, one of which is the correct answer. Provide the questions and answers in JSON format with the following structure: {\"question\": \"Your question here\", \"answer\": \"The answer to the question here\", \"options\": [\"Option 1\", \"Option 2\", \"Option 3\", \"Option 4\"]}. Make sure to provide AS MUCH QUESTIONS WITH THEIR SPECIFIC ANSWERS AS POSSIBLE. If the text is too short, generate questions based on the main ideas or concepts. Return a JSON array of such objects. For multiple choice, \"answer\" must be copied exactly from one of the options. No extra text and no code fences, just the JSON array.";
        $prompt = substr(json_encode($objectiveFormat, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 1, -1);
        $response = $this->client->prompt($prompt);
        $parsed = $this->parseObjectiveQuestionsMessage($response->message);
        return $parsed;
    }



}
