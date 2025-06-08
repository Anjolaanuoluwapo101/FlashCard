<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StudyBuddySession extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'quiz_id',
        'current_chunk',
        'current_mode', // 'objective' or 'theory'
        'progress', // JSON: {chunk: {mode: {question_id: status}}}
        'completed_at',
    ];

    protected $casts = [
        'progress' => 'array',
        'completed_at' => 'datetime',
    ];
}
