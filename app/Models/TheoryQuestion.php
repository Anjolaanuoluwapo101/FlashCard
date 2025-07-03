<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TheoryQuestion extends Model
{
    protected $fillable = [
        'file_chunk_question_id',
        'question',
        'answer',
    ];

    public function fileChunkQuestion()
    {
        return $this->belongsTo(FileChunkQuestion::class, 'file_chunk_question_id', 'id');
    }

    public function quiz()
    {
        return null;
    }
}
