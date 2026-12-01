<?php

namespace Tests\Feature;

use App\Models\FileChunkQuestion;
use App\Models\Module;
use App\Models\ModuleFile;
use App\Models\ObjectiveQuestion;
use App\Models\PDF;
use App\Models\QuestionComplexity;
use App\Models\QuestionDraft;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\User;
use App\Services\MasteryProgressService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class QueryCountTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->user = User::factory()->create(['email_verified_at' => now()]);
        $this->actingAs($this->user);
    }

    private function seedModules(int $count): void
    {
        for ($i = 0; $i < $count; $i++) {
            $module = Module::factory()->create(['user_id' => $this->user->id]);
            $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
            ModuleFile::factory()->create(['module_id' => $module->id, 'file_type' => 'pdf', 'file_id' => $pdf->id]);
            $chunk = FileChunkQuestion::factory()->create([
                'user_id' => $this->user->id,
                'file_id' => $pdf->id,
                'file_type' => PDF::class,
            ]);
            $question = ObjectiveQuestion::factory()->create(['file_chunk_question_id' => $chunk->id]);
            QuestionComplexity::factory()->create([
                'user_id' => $this->user->id,
                'question_id' => $question->id,
                'question_type' => 'objective',
                'complexity' => 3,
            ]);
        }
    }

    private function countQueries(callable $request): int
    {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $request();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        return $count;
    }

    public function test_mastery_queries_do_not_grow_with_module_count(): void
    {
        $this->seedModules(2);
        $small = $this->countQueries(fn () => $this->getJson(route('mastery.data'))->assertOk());

        Cache::flush();
        $this->seedModules(8);
        $large = $this->countQueries(fn () => $this->getJson(route('mastery.data'))->assertOk());

        $this->assertSame($small, $large, 'mastery.data query count depends on module count (N+1)');
    }

    public function test_quiz_list_queries_do_not_grow_with_quiz_count(): void
    {
        $makeQuizzes = function (int $n) {
            for ($i = 0; $i < $n; $i++) {
                $chunk = FileChunkQuestion::factory()->create(['user_id' => $this->user->id]);
                $quiz = Quiz::factory()->create(['user_id' => $this->user->id, 'chunk_ids' => [$chunk->id]]);
                QuizAttempt::factory()->create(['user_id' => $this->user->id, 'quiz_id' => $quiz->id, 'status' => 'submitted']);
                QuestionDraft::factory()->create(['user_id' => $this->user->id, 'quiz_id' => $quiz->id]);
            }
        };

        $makeQuizzes(2);
        $small = $this->countQueries(fn () => $this->getJson(route('quiz.getAll'))->assertOk());
        $makeQuizzes(6);
        $large = $this->countQueries(function () use (&$body) {
            $body = $this->getJson(route('quiz.getAll'))->assertOk()->json('quizzes');
        });

        $this->assertSame($small, $large, 'quiz list query count depends on quiz count (N+1)');
        $this->assertCount(8, $body);
        $this->assertTrue($body[0]['is_attempted']);
        $this->assertTrue($body[0]['has_draft']);
        $this->assertCount(1, $body[0]['chunks']);
        $this->assertCount(1, $body[0]['file_chunk_questions']);
    }

    public function test_mastery_report_is_cached_until_the_user_is_invalidated(): void
    {
        $this->seedModules(1);
        $service = app(MasteryProgressService::class);

        $first = $service->getModuleProgress($this->user->id);
        $cachedQueries = $this->countQueries(fn () => $service->getModuleProgress($this->user->id));
        $this->assertSame(0, $cachedQueries);

        $this->seedModules(1);
        $this->assertCount(count($first), $service->getModuleProgress($this->user->id));

        $service->forgetUser($this->user->id);
        $this->assertCount(count($first) + 1, $service->getModuleProgress($this->user->id));
    }
}
