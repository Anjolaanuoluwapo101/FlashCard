<?php

namespace Tests\Unit;

use App\Services\QuestionResponseParser;
use PHPUnit\Framework\TestCase;

class QuestionResponseParserTest extends TestCase
{
    public function test_fenced_json_list_is_parsed(): void
    {
        $raw = "Here you go:\n```json\n[{\"question\":\"Q1\",\"answer\":\"A1\"},{\"question\":\"Q2\",\"answer\":\"A2\"}]\n```";

        $this->assertCount(2, QuestionResponseParser::theory($raw));
    }

    public function test_single_object_is_treated_as_one_question(): void
    {
        $questions = QuestionResponseParser::theory('{"question":"Q","answer":"A"}');

        $this->assertSame([['question' => 'Q', 'answer' => 'A']], $questions);
    }

    public function test_questions_wrapper_is_unwrapped(): void
    {
        $raw = '{"questions":[{"question":"Q","answer":"A"}]}';

        $this->assertCount(1, QuestionResponseParser::theory($raw));
    }

    public function test_back_to_back_objects_are_collected(): void
    {
        $raw = '{"question":"Q1","answer":"A1"} {"question":"Q2","answer":"A2"}';

        $this->assertCount(2, QuestionResponseParser::theory($raw));
    }

    public function test_garbage_and_wrong_shapes_yield_nothing_instead_of_throwing(): void
    {
        $this->assertSame([], QuestionResponseParser::theory('I cannot do that.'));
        $this->assertSame([], QuestionResponseParser::theory('{"a":"b","c":"d"}'));
        $this->assertSame([], QuestionResponseParser::theory('["just","strings"]'));
        $this->assertSame([], QuestionResponseParser::objective('{"question":["x"],"answer":"y"}'));
    }

    public function test_objective_answer_letter_resolves_to_option_text(): void
    {
        $raw = '[{"question":"Q","answer":"B","options":["One","Two","Three","Four"]}]';

        $this->assertSame('Two', QuestionResponseParser::objective($raw)[0]['answer']);
    }

    public function test_objective_answer_matches_option_case_insensitively(): void
    {
        $raw = '[{"question":"Q","answer":"paris","options":["London","Paris"]}]';

        $this->assertSame('Paris', QuestionResponseParser::objective($raw)[0]['answer']);
    }

    public function test_objective_with_answer_outside_options_is_dropped(): void
    {
        $raw = '[{"question":"Q","answer":"Rome","options":["London","Paris"]}]';

        $this->assertSame([], QuestionResponseParser::objective($raw));
    }

    public function test_objective_options_are_deduplicated_and_need_at_least_two(): void
    {
        $dup = '[{"question":"Q","answer":"A","options":["A","A"]}]';
        $ok = '[{"question":"Q","answer":"A","options":["A","A","B"]}]';

        $this->assertSame([], QuestionResponseParser::objective($dup));
        $this->assertSame(['A', 'B'], QuestionResponseParser::objective($ok)[0]['options']);
    }
}
