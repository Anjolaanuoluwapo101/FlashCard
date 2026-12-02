<?php

namespace App\Interfaces;

interface AIServiceInterface
{
    /**
     * Generate theory questions from text.
     *
     * @param string $text
     * @return array
     */
    public function generateTheoryQuestionsFromText(string $text): array;

    /**
     * Generate objective (multiple choice) questions from text.
     *
     * @param string $text
     * @return array
     */
    public function generateObjectiveQuestionsFromText(string $text): array;

    /**
     * Send a raw prompt to the AI service.
     *
     * @param string $prompt
     * @param array{temperature?: float} $options Providers apply what they support.
     * @return string
     */
    public function prompt(string $prompt, array $options = []): string;
}
