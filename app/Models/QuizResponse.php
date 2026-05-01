<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class QuizResponse extends Model
{
    use HasFactory;

    protected $fillable = [
        'quiz_attempt_id',
        'question_id',
        'question_type',
        'user_answer',
        'score',
        'is_correct',
        'graded_at',
        'grading_notes',
    ];

    protected $casts = [
        'user_answer' => 'array',
        'score' => 'decimal:2',
        'is_correct' => 'boolean',
        'graded_at' => 'datetime',
    ];

    public function quizAttempt()
    {
        return $this->belongsTo(QuizAttempt::class);
    }

    public function question()
    {
        return $this->question_type === 'objective'
            ? $this->belongsTo(ObjectiveQuestion::class, 'question_id')
            : $this->belongsTo(TheoryQuestion::class, 'question_id');
    }
}