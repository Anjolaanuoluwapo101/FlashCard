<?php

namespace App\Services;

use AdaiasMagdiel\MetaAI\Client;

class MetaAIService
{
    protected static ?MetaAIService $instance = null;
    protected Client $client;

    public function __construct()
    {
        $this->client = new Client();
    }

    public static function getInstance(): MetaAIService
    {
        if (self::$instance === null) {
            self::$instance = new MetaAIService();
        }
        return self::$instance;
    }

    // private function __clone() {}
    // private function __wakeup() {}

    public function prompt(string $prompt): string
    {
        $response = $this->client->prompt($prompt);
        return $response->message;
    }

    /**
     * Attempts to parse the MetaAI message string for theory questions into a valid JSON array.
     * If the message is not valid JSON, tries to wrap objects in an array and fix formatting.
     */
    protected function parseTheoryQuestionsMessage(string $message)
    {
        // Try direct decode
        $json = json_decode($message, true);
        if ($json !== null) {
            return $json;
        }
        // Try to wrap space-separated objects in an array
        $pattern = '/\}\s*\{/';

        $fixed = preg_replace($pattern, '},{', trim($message));
        $fixed = "[{$fixed}]";
        $json = json_decode($fixed, true);
        if ($json !== null) {
            return $json;
        }
        // If still not valid, return original message for debugging
        return $message;
    }

    public function generateTheoryQuestionsFromText(string $text)
    {
        $theoryFormat = "Generate questions from the following text: {$text} and provide them in JSON format with the following structure: {{\"question\": \"Your question here\", \"answer\": \"The answer to the question here\"}, {\"question\": \"Your question here\", \"answer\": \"The answer to the question here\"}} .Make sure to provide AS MUCH QUESTIONS WITH THEIR SPECIFIC ANSWERS AS POSSIBLE. If the text is too short, generate questions based on the main ideas or concepts. No extra text should be included in the response, just the JSON structure.";
        $prompt = substr(json_encode($theoryFormat, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 1, -1);
        // $prompt = 'Hello Sir';
        $response = $this->client->prompt($prompt);
        $parsed = $this->parseTheoryQuestionsMessage($response->message);
        // return $parsed;
        return $response->message;
    }

    /**
     * Attempts to parse the MetaAI message string into a valid JSON array.
     * If the message is not valid JSON, tries to wrap objects in an array and fix formatting.
     */
    protected function parseObjectiveQuestionsMessage(string $message)
    {
        // Try direct decode
        $json = json_decode($message, true);
        if ($json !== null) {
            return $json;
        }
        // Try to wrap space-separated objects in an array
        $pattern = '/\}\s*\{/';

        $fixed = preg_replace($pattern, '},{', trim($message));
        $fixed = "[{$fixed}]";
        $json = json_decode($fixed, true);
        if ($json !== null) {
            return $json;
        }
        // If still not valid, return original message for debugging
        return $message;
    }

    public function generateObjectiveQuestionsFromText(string $text)
    {
        $objectiveFormat = "Generate questions from the following text: {$text} , provide answer to each question along with three other options, one of which is the correct answer. Provide the questions and answers in JSON format with the following structure: {\"question\": \"Your question here\", \"answer\": \"The answer to the question here\", \"options\": [\"Option 1\", \"Option 2\", \"Option 3\", \"Option 4\"]}. Make sure to provide AS MUCH QUESTIONS WITH THEIR SPECIFIC ANSWERS AS POSSIBLE. If the text is too short, generate questions based on the main ideas or concepts. No extra text should be included in the response, just the JSON structure.";
        $prompt = substr(json_encode($objectiveFormat, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 1, -1);
        $response = $this->client->prompt($prompt);
        $parsed = $this->parseObjectiveQuestionsMessage($response->message);
        return $parsed;
    }



}
