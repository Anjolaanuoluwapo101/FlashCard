<?php

namespace App\Services;

/**
 * Turns a raw model reply into validated question rows.
 *
 * Models wrap JSON in prose or code fences, return one object instead of a
 * list, or emit objects back to back. Anything that cannot be used is dropped
 * here so callers only ever see well-formed questions.
 */
class QuestionResponseParser
{
    private const MIN_OPTIONS = 2;

    /**
     * @return array<int, array{question: string, answer: string}>
     */
    public static function theory(string $raw): array
    {
        $questions = [];
        foreach (self::decodeList($raw) as $item) {
            $question = self::text($item['question'] ?? null);
            $answer = self::text($item['answer'] ?? null);
            if ($question === '' || $answer === '') {
                continue;
            }
            $questions[] = ['question' => $question, 'answer' => $answer];
        }

        return $questions;
    }

    /**
     * @return array<int, array{question: string, answer: string, options: array<int, string>}>
     */
    public static function objective(string $raw): array
    {
        $questions = [];
        foreach (self::decodeList($raw) as $item) {
            $question = self::text($item['question'] ?? null);
            $answer = self::text($item['answer'] ?? null);
            $options = self::options($item['options'] ?? null);
            if ($question === '' || $answer === '' || count($options) < self::MIN_OPTIONS) {
                continue;
            }

            $resolved = self::resolveAnswer($answer, $options);
            if ($resolved === null) {
                continue;
            }

            $questions[] = ['question' => $question, 'answer' => $resolved, 'options' => $options];
        }

        return $questions;
    }

    /**
     * @return array<int, array<mixed>>
     */
    private static function decodeList(string $raw): array
    {
        $decoded = self::decode($raw);
        if (!is_array($decoded)) {
            return [];
        }

        // {"questions": [...]} wrapper
        if (isset($decoded['questions']) && is_array($decoded['questions'])) {
            $decoded = $decoded['questions'];
        }

        // A single question object instead of a list
        if (array_key_exists('question', $decoded)) {
            $decoded = [$decoded];
        }

        return array_values(array_filter($decoded, 'is_array'));
    }

    private static function decode(string $raw): mixed
    {
        $text = trim($raw);
        // Reasoning models and chatty replies put the JSON between prose or fences.
        $text = preg_replace('/^```[a-zA-Z]*\s*|\s*```$/m', '', $text) ?? $text;
        $text = trim($text);

        $json = json_decode($text, true);
        if ($json !== null) {
            return $json;
        }

        $start = self::firstPosition($text);
        $end = max((int) strrpos($text, ']'), (int) strrpos($text, '}'));
        if ($start !== null && $end > $start) {
            $slice = substr($text, $start, $end - $start + 1);
            $json = json_decode($slice, true);
            if ($json !== null) {
                return $json;
            }

            // Objects emitted back to back without a list around them.
            $wrapped = '[' . preg_replace('/\}\s*,?\s*\{/', '},{', $slice) . ']';
            $json = json_decode($wrapped, true);
            if ($json !== null) {
                return $json;
            }
        }

        return null;
    }

    private static function firstPosition(string $text): ?int
    {
        $positions = array_filter([strpos($text, '['), strpos($text, '{')], fn ($p) => $p !== false);

        return $positions === [] ? null : min($positions);
    }

    private static function text(mixed $value): string
    {
        return is_string($value) || is_numeric($value) ? trim((string) $value) : '';
    }

    /**
     * @return array<int, string>
     */
    private static function options(mixed $value): array
    {
        if (!is_array($value)) {
            return [];
        }

        $options = [];
        foreach ($value as $option) {
            $text = self::text($option);
            if ($text !== '' && !in_array($text, $options, true)) {
                $options[] = $text;
            }
        }

        return $options;
    }

    /**
     * The stored answer must be the text of one of the options. Models often
     * answer with a letter ("B") or the option text in a different case.
     *
     * @param array<int, string> $options
     */
    private static function resolveAnswer(string $answer, array $options): ?string
    {
        foreach ($options as $option) {
            if (mb_strtolower($option) === mb_strtolower($answer)) {
                return $option;
            }
        }

        if (preg_match('/^\(?([A-Za-z])[\).:]?$/', $answer, $m) === 1) {
            $index = ord(strtoupper($m[1])) - ord('A');
            if (isset($options[$index])) {
                return $options[$index];
            }
        }

        return null;
    }
}
