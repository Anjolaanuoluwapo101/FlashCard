<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QuestionDraft extends Model
{
    protected $fillable = [
        'file_chunk_question_id',
        'user_id',
        'objective_answers', // JSON: { question_id: answer }
        'theory_answers',    // JSON: { question_id: answer }
    ];

    protected $casts = [
        'objective_answers' => 'array',
        'theory_answers' => 'array',
    ];

    public function chunk()
    {
        return $this->belongsTo(\App\Models\FileChunkQuestion::class, 'file_chunk_question_id');
    }

    public function user()
    {
        return $this->belongsTo(\App\Models\User::class);
    }
}
