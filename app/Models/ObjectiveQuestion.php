<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ObjectiveQuestion extends Model
{
    use HasFactory;
    protected $fillable = [
        'file_chunk_question_id',
        'question',
        'answer',
        'options',
    ];

    // Correct answers are graded server-side and must never reach the client.
    protected $hidden = ['answer'];

    protected $casts = [
        'options' => 'array',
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
