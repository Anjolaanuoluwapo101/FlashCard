<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class QuestionComplexity extends Model
{
    use HasFactory;

    protected $fillable = [
        'question_id', // Foreign key to the question (objective or theory)
        'question_type', // 'objective' or 'theory'
        'complexity', // e.g., 'easy', 'medium', 'hard'
    ];

    protected $attributes = [
        'complexity' => 'easy',
    ];
}
