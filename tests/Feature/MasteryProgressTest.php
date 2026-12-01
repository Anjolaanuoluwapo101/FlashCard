<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Module;
use App\Models\ModuleFile;
use App\Models\PDF;
use App\Models\FileChunkQuestion;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;
use App\Models\QuestionComplexity;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use Illuminate\Foundation\Testing\RefreshDatabase;

class MasteryProgressTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create(['email_verified_at' => now()]);
        $this->actingAs($this->user);
    }

    /** @test */
    public function mastery_data_returns_trend_heatmap_and_modules()
    {
        $this->seedModuleWithQuestions('Biology 101', 4, [3, 3, 1, 1]);

        $response = $this->getJson(route('mastery.data'));

        $response->assertStatus(200)
            ->assertJsonStructure([
                'modules',
                'trend' => ['series', 'total_questions', 'total_mastered', 'overall_percent'],
                'heatmap',
                'weak_areas',
            ]);
    }

    /** @test */
    public function mastery_trend_reports_correct_totals()
    {
        $this->seedModuleWithQuestions('Biology 101', 4, [3, 3, 1, 1]);

        $response = $this->getJson(route('mastery.data'));

        $response->assertStatus(200)
            ->assertJsonFragment([
                'total_questions' => 4,
                'total_mastered' => 2,
                'overall_percent' => 50.0,
            ]);
    }

    /** @test */
    public function mastery_heatmap_has_one_row_per_chunk_with_heat_level()
    {
        $module = $this->seedModuleWithQuestions('Chemistry', 4, [3, 1, 1, 1]);

        $response = $this->getJson(route('mastery.data'));
        $heatmap = $response->json('heatmap');

        $this->assertCount(1, $heatmap);
        $this->assertEquals($module->id, $heatmap[0]['module_id']);
        $this->assertEquals('Chemistry', $heatmap[0]['module_name']);
        $this->assertEquals(4, $heatmap[0]['total_questions']);
        $this->assertEquals(1, $heatmap[0]['mastered_questions']);
        $this->assertEquals(3, $heatmap[0]['struggling_questions']);
        $this->assertEquals(25.0, $heatmap[0]['mastery_percent']);
        // 3 of 4 struggling is >= 50% ratio => critical
        $this->assertEquals('critical', $heatmap[0]['heat']);
    }

    /** @test */
    public function mastery_heatmap_flags_strong_sections_when_no_struggling()
    {
        $this->seedModuleWithQuestions('Math', 2, [3, 3]);

        $response = $this->getJson(route('mastery.data'));
        $heatmap = $response->json('heatmap');

        $this->assertCount(1, $heatmap);
        $this->assertEquals('strong', $heatmap[0]['heat']);
        $this->assertEquals(0, $heatmap[0]['struggling_questions']);
        $this->assertEquals(100.0, $heatmap[0]['mastery_percent']);
    }

    /** @test */
    public function mastery_heatmap_sorts_worst_sections_first()
    {
        $module = Module::factory()->create(['user_id' => $this->user->id, 'name' => 'Mixed']);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::factory()->create(['module_id' => $module->id, 'file_type' => 'pdf', 'file_id' => $pdf->id]);

        // Good chunk: no struggling
        $goodChunk = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => 'App\Models\PDF',
            'summary' => 'Good section',
        ]);
        foreach ([3, 3] as $complexity) {
            $q = ObjectiveQuestion::factory()->create(['file_chunk_question_id' => $goodChunk->id]);
            QuestionComplexity::factory()->create([
                'user_id' => $this->user->id,
                'question_id' => $q->id,
                'question_type' => 'objective',
                'complexity' => $complexity,
            ]);
        }

        // Bad chunk: mostly struggling
        $badChunk = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => 'App\Models\PDF',
            'summary' => 'Bad section',
        ]);
        foreach ([1, 1, 2] as $complexity) {
            $q = ObjectiveQuestion::factory()->create(['file_chunk_question_id' => $badChunk->id]);
            QuestionComplexity::factory()->create([
                'user_id' => $this->user->id,
                'question_id' => $q->id,
                'question_type' => 'objective',
                'complexity' => $complexity,
            ]);
        }

        $response = $this->getJson(route('mastery.data'));
        $heatmap = $response->json('heatmap');

        $this->assertCount(2, $heatmap);
        // Worst section must come first
        $this->assertEquals($badChunk->id, $heatmap[0]['chunk_id']);
        $this->assertEquals('Bad section', $heatmap[0]['summary']);
        $this->assertEquals($goodChunk->id, $heatmap[1]['chunk_id']);
    }

    /** @test */
    public function mastery_trend_includes_quiz_attempt_scores()
    {
        $this->seedModuleWithQuestions('Physics', 1, [3]);

        $quiz = Quiz::factory()->create(['user_id' => $this->user->id]);

        QuizAttempt::factory()->create([
            'user_id' => $this->user->id,
            'quiz_id' => $quiz->id,
            'status' => 'submitted',
            'submitted_at' => now(),
            'total_score' => 80.00,
        ]);

        $response = $this->getJson(route('mastery.data'));
        $series = $response->json('trend.series');

        $today = now()->format('Y-m-d');
        $todayPoint = collect($series)->firstWhere('date', $today);

        $this->assertNotNull($todayPoint);
        $this->assertEqualsWithDelta(80.0, (float) $todayPoint['avg_score'], 0.01);
        $this->assertEquals(1, $todayPoint['mastered_cumulative']);
    }

    /** @test */
    public function mastery_data_returns_empty_state_for_new_user()
    {
        $response = $this->getJson(route('mastery.data'));

        $response->assertStatus(200)
            ->assertJson([
                'modules' => [],
                'heatmap' => [],
                'weak_areas' => [],
                'trend' => [
                    'total_questions' => 0,
                    'total_mastered' => 0,
                    'overall_percent' => 0,
                ],
            ]);
    }

    /** @test */
    public function mastery_data_only_includes_own_modules()
    {
        $otherUser = User::factory()->create();
        $otherModule = Module::factory()->create(['user_id' => $otherUser->id, 'name' => 'Not Mine']);
        $otherPdf = PDF::factory()->create(['user_id' => $otherUser->id]);
        ModuleFile::factory()->create([
            'module_id' => $otherModule->id,
            'file_type' => 'pdf',
            'file_id' => $otherPdf->id,
        ]);
        FileChunkQuestion::factory()->create([
            'user_id' => $otherUser->id,
            'file_id' => $otherPdf->id,
            'file_type' => 'App\Models\PDF',
        ]);

        $this->seedModuleWithQuestions('Mine', 2, [3, 3]);

        $response = $this->getJson(route('mastery.data'));

        $response->assertStatus(200)
            ->assertJsonCount(1, 'modules')
            ->assertJsonCount(1, 'heatmap')
            ->assertJsonFragment(['module_name' => 'Mine']);
    }

    /** @test */
    public function mastery_page_is_accessible()
    {
        $response = $this->get('/mastery');

        $response->assertStatus(200);
    }

    /**
     * Create a module with one PDF, one chunk, and N questions with the given complexities.
     */
    protected function seedModuleWithQuestions(string $name, int $questionCount, array $complexities): Module
    {
        $module = Module::factory()->create(['user_id' => $this->user->id, 'name' => $name]);
        $pdf = PDF::factory()->create(['user_id' => $this->user->id]);
        ModuleFile::factory()->create([
            'module_id' => $module->id,
            'file_type' => 'pdf',
            'file_id' => $pdf->id,
        ]);

        $chunk = FileChunkQuestion::factory()->create([
            'user_id' => $this->user->id,
            'file_id' => $pdf->id,
            'file_type' => 'App\Models\PDF',
            'summary' => $name . ' basics',
        ]);

        for ($i = 0; $i < $questionCount; $i++) {
            $question = ($i % 2 === 0)
                ? ObjectiveQuestion::factory()->create(['file_chunk_question_id' => $chunk->id])
                : TheoryQuestion::factory()->create(['file_chunk_question_id' => $chunk->id]);

            QuestionComplexity::factory()->create([
                'user_id' => $this->user->id,
                'question_id' => $question->id,
                'question_type' => $question instanceof ObjectiveQuestion ? 'objective' : 'theory',
                'complexity' => $complexities[$i],
            ]);
        }

        return $module;
    }
}