<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class QuestionComplexity extends Model
{
    use HasFactory;

    public const DEFAULT_COMPLEXITY = 2;

    protected $fillable = [
        'user_id',
        'question_id', // Foreign key to the question (objective or theory)
        'question_type', // 'objective' or 'theory'
        'complexity', // 1 (struggling) to 3 (mastered)
    ];

    protected $attributes = [
        'complexity' => self::DEFAULT_COMPLEXITY,
    ];

    protected $casts = [
        'complexity' => 'integer',
    ];
}
