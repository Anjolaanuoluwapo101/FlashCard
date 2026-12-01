<?php

namespace Tests\Feature;

use App\Models\DOC;
use App\Models\DOCX;
use App\Models\QuestionComplexity;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FileModelsTest extends TestCase
{
    use RefreshDatabase;

    private function attrs(User $user): array
    {
        return [
            'user_id' => $user->id,
            'unique_name' => 'u.txt',
            'original_name' => 'a',
            'mime_type' => 'x',
            'size' => 1,
            'hash' => 'h',
            'stored_text_file_path' => 'p',
            'position' => 0,
        ];
    }

    public function test_docx_and_doc_keep_user_id_on_create(): void
    {
        $user = User::factory()->create();

        $this->assertSame($user->id, DOCX::create($this->attrs($user))->fresh()->user_id);
        $this->assertSame($user->id, DOC::create($this->attrs($user))->fresh()->user_id);
    }

    public function test_question_complexity_defaults_to_integer_two(): void
    {
        $row = QuestionComplexity::create([
            'user_id' => User::factory()->create()->id,
            'question_id' => 1,
            'question_type' => 'objective',
        ])->fresh();

        $this->assertSame(2, $row->complexity);
    }

    public function test_two_users_can_hold_separate_complexity_for_the_same_question(): void
    {
        [$a, $b] = User::factory()->count(2)->create();
        $key = ['question_id' => 7, 'question_type' => 'objective'];

        QuestionComplexity::create($key + ['user_id' => $a->id, 'complexity' => 3]);
        QuestionComplexity::create($key + ['user_id' => $b->id, 'complexity' => 1]);

        $this->assertSame(3, QuestionComplexity::where('user_id', $a->id)->where($key)->value('complexity'));
        $this->assertSame(1, QuestionComplexity::where('user_id', $b->id)->where($key)->value('complexity'));
    }

    public function test_one_user_cannot_hold_two_rows_for_the_same_question(): void
    {
        $user = User::factory()->create();
        $row = ['user_id' => $user->id, 'question_id' => 7, 'question_type' => 'objective'];
        QuestionComplexity::create($row);

        $this->expectException(\Illuminate\Database\QueryException::class);
        QuestionComplexity::create($row);
    }
}
