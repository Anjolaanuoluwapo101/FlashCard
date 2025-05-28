<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use App\Models\ObjectiveQuestion;
use App\Models\TheoryQuestion;

class FileChunkQuestion extends Model
{
    protected $fillable = [
        'file_id',
        'file_type',
        'file_hash', // Added for file identification
        'user_id',
        'start_position',
        'stop_position',
        // 'questions', // JSON
        'format', // 'objective' or 'theory'
    ];

    protected $casts = [
        'questions' => 'array',
    ];

    public function objectiveQuestions()
    {
        return $this->hasMany(ObjectiveQuestion::class, 'file_chunk_question_id','id');
    }
    public function theoryQuestions()
    {
        return $this->hasMany(TheoryQuestion::class, 'file_chunk_question_id', 'id');    
    }
    public function questionDrafts()
    {
        return $this->hasMany(QuestionDraft::class, 'file_chunk_question_id', 'id');
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
