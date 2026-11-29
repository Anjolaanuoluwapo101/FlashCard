<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class QuestionDraft extends Model
{
    use HasFactory;
    protected $fillable = [
        'quiz_id', // now using quiz_id
        'user_id',
        'objective_answers', // JSON: { question_id: answer }
        'theory_answers',    // JSON: { question_id: answer }
    ];

    protected $casts = [
        'objective_answers' => 'array',
        'theory_answers' => 'array',
    ];

    public function quiz()
    {
        return $this->belongsTo(\App\Models\Quiz::class, 'quiz_id');
    }

    public function user()
    {
        return $this->belongsTo(\App\Models\User::class);
    }
}
