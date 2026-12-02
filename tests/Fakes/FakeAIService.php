<?php

namespace Tests\Fakes;

use App\Interfaces\AIServiceInterface;

/**
 * Deterministic AI stand-in so tests never reach a real provider.
 */
class FakeAIService implements AIServiceInterface
{
    public function generateTheoryQuestionsFromText(string $text): array
    {
        return [
            ['question' => 'Fake theory question?', 'answer' => 'Fake theory answer'],
        ];
    }

    public function generateObjectiveQuestionsFromText(string $text): array
    {
        return [
            [
                'question' => 'Fake objective question?',
                'answer' => 'A',
                'options' => ['A' => 'Right', 'B' => 'Wrong', 'C' => 'Wrong', 'D' => 'Wrong'],
            ],
        ];
    }

    public function prompt(string $prompt, array $options = []): string
    {
        return json_encode(['is_correct' => true, 'feedback' => 'Fake feedback', 'score' => 1]);
    }
}
