<?php

namespace Tests\Feature;

use App\Interfaces\AIServiceInterface;
use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\PDF;
use App\Models\Quiz;
use App\Models\TheoryQuestion;
use App\Models\User;
use App\Services\AiChunkSummarizer;
use App\Services\ChunkQuestionGeneratorService;
use App\Services\TextFileChunkReader;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class QuestionGenerationTest extends TestCase
{
    use RefreshDatabase;

    private function fileWithText(string $text): PDF
    {
        $disk = config('filesystems.default');
        Storage::fake($disk);
        $file = PDF::factory()->create();
        Storage::disk($disk)->put($file->stored_text_file_path, $text);

        return $file;
    }

    private function chunkFor(PDF $file, int $start, int $stop): FileChunkQuestion
    {
        return FileChunkQuestion::factory()->create([
            'file_id' => $file->id,
            'file_type' => PDF::class,
            'file_hash' => $file->hash,
            'user_id' => $file->user_id,
            'start_position' => $start,
            'stop_position' => $stop,
        ]);
    }

    private function generatorWith(AIServiceInterface $ai): ChunkQuestionGeneratorService
    {
        return new ChunkQuestionGeneratorService(new TextFileChunkReader(), $ai, new AiChunkSummarizer($ai));
    }

    private function ai(array $objective = [], array $theory = [], ?\Throwable $throws = null): AIServiceInterface
    {
        return new class($objective, $theory, $throws) implements AIServiceInterface {
            public function __construct(private array $objective, private array $theory, private ?\Throwable $throws) {}
            public function generateObjectiveQuestionsFromText(string $text): array { return $this->go($this->objective); }
            public function generateTheoryQuestionsFromText(string $text): array { return $this->go($this->theory); }
            public function prompt(string $prompt, array $options = []): string { return 'A short summary.'; }
            private function go(array $rows): array { if ($this->throws) { throw $this->throws; } return $rows; }
        };
    }

    public function test_empty_ai_result_is_reported_as_failure_and_stores_nothing(): void
    {
        $file = $this->fileWithText(str_repeat('Some real content. ', 40));
        $chunk = $this->chunkFor($file, 0, 500);

        $result = $this->generatorWith($this->ai())->generateQuestionsForChunkRecord($chunk, 'objective');

        $this->assertFalse($result);
        $this->assertSame(0, ObjectiveQuestion::count());
    }

    public function test_type_error_from_the_ai_layer_is_contained(): void
    {
        $file = $this->fileWithText(str_repeat('Some real content. ', 40));
        $chunk = $this->chunkFor($file, 0, 500);

        $result = $this->generatorWith($this->ai(throws: new \TypeError('bad shape')))
            ->generateQuestionsForChunkRecord($chunk, 'theory');

        $this->assertFalse($result);
    }

    public function test_blank_or_missing_text_is_a_failure_not_success(): void
    {
        $file = $this->fileWithText("\n\n   \n");
        $chunk = $this->chunkFor($file, 0, 6);
        $gone = $this->chunkFor($file, 0, 6);
        $gone->update(['file_id' => 999999]);

        $generator = $this->generatorWith($this->ai([['question' => 'q', 'answer' => 'a', 'options' => ['a', 'b']]]));

        $this->assertFalse($generator->generateQuestionsForChunkRecord($chunk, 'objective'));
        $this->assertFalse($generator->generateQuestionsForChunkRecord($gone->fresh(), 'objective'));
    }

    public function test_questions_are_saved_once_and_repeat_calls_do_not_duplicate(): void
    {
        $file = $this->fileWithText(str_repeat('Some real content. ', 40));
        $chunk = $this->chunkFor($file, 0, 500);
        $generator = $this->generatorWith($this->ai(theory: [
            ['question' => 'Q1', 'answer' => 'A1'],
            ['question' => 'Q2', 'answer' => 'A2'],
        ]));

        $this->assertNotFalse($generator->generateQuestionsForChunkRecord($chunk, 'theory'));
        $this->assertNotFalse($generator->generateQuestionsForChunkRecord($chunk, 'theory'));

        $this->assertSame(2, TheoryQuestion::count());
    }

    public function test_a_bad_row_rolls_back_the_whole_chunk(): void
    {
        $file = $this->fileWithText(str_repeat('Some real content. ', 40));
        $chunk = $this->chunkFor($file, 0, 500);
        $generator = $this->generatorWith($this->ai(theory: [
            ['question' => 'Q1', 'answer' => 'A1'],
            ['answer' => 'no question key'],
        ]));

        $this->assertFalse($generator->generateQuestionsForChunkRecord($chunk, 'theory'));
        $this->assertSame(0, TheoryQuestion::count());
    }

    public function test_regeneration_reads_the_recorded_range_without_moving_position(): void
    {
        $file = $this->fileWithText('0123456789abcdefghij');

        $text = (new TextFileChunkReader())->readRange($file, 5, 6);

        $this->assertSame('56789a', $text);
        $this->assertSame(0, (int) $file->fresh()->position);
    }

    public function test_early_paragraph_break_does_not_produce_a_tiny_chunk(): void
    {
        $body = str_repeat('This is a sentence about the topic. ', 60);
        $file = $this->fileWithText("Intro\n\n" . $body);

        $chunk = (new TextFileChunkReader(1000, 400))->readChunk($file);

        $this->assertGreaterThanOrEqual(400, strlen($chunk));
    }

    public function test_hard_limit_never_splits_a_multibyte_character(): void
    {
        $file = $this->fileWithText(str_repeat("\u{00E9}", 3000));

        $chunk = (new TextFileChunkReader(1001, 400))->readChunk($file);

        $this->assertTrue(mb_check_encoding($chunk, 'UTF-8'));
        $this->assertSame(1000, strlen($chunk));
    }

    public function test_a_short_tail_is_absorbed_into_the_last_chunk(): void
    {
        $text = str_repeat('word ', 220); // 1100 bytes, just over a 1000-byte limit
        $file = $this->fileWithText($text);

        $chunk = (new TextFileChunkReader(1000, 400))->readChunk($file);

        $this->assertSame($text, $chunk);
        $this->assertNull((new TextFileChunkReader(1000, 400))->readChunk($file));
    }

    public function test_summary_falls_back_to_a_clean_excerpt_when_the_provider_fails(): void
    {
        $failing = new class implements AIServiceInterface {
            public int $calls = 0;
            public function generateObjectiveQuestionsFromText(string $text): array { return []; }
            public function generateTheoryQuestionsFromText(string $text): array { return []; }
            public function prompt(string $prompt, array $options = []): string { $this->calls++; throw new \RuntimeException('down'); }
        };
        $summarizer = new AiChunkSummarizer($failing);
        $text = str_repeat("\u{00E9}clair pastry ", 60);

        $first = $summarizer->summarize($text);
        $summarizer->summarize($text);

        $this->assertTrue(mb_check_encoding($first, 'UTF-8'));
        $this->assertLessThanOrEqual(203, mb_strlen($first));
        $this->assertSame(1, $failing->calls, 'provider is not retried after the first failure');
    }

    public function test_attempt_page_requires_generated_questions(): void
    {
        $user = User::factory()->create();
        $file = $this->fileWithText('text');
        $chunk = $this->chunkFor($file, 0, 4);
        $quiz = Quiz::factory()->create([
            'user_id' => $user->id,
            'chunk_ids' => [$chunk->id],
            'generation_progress' => json_encode(['processed' => 1, 'total' => 1]),
        ]);

        $this->actingAs($user)->get(route('quiz.index', $quiz->link_id))->assertStatus(422);

        ObjectiveQuestion::factory()->create(['file_chunk_question_id' => $chunk->id]);

        $this->actingAs($user)->get(route('quiz.index', $quiz->link_id))->assertOk();
    }

    public function test_attempt_page_is_blocked_until_generation_finishes(): void
    {
        $user = User::factory()->create();
        $quiz = Quiz::factory()->create([
            'user_id' => $user->id,
            'generation_progress' => json_encode(['processed' => 1, 'total' => 3]),
        ]);

        $this->actingAs($user)->get(route('quiz.index', $quiz->link_id))->assertStatus(409);
    }
}
