<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Quiz extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'chunk_ids', // JSON array of selected FileChunkQuestion IDs
        'passcode', // nullable
        'link_id', // unique string for quiz access
        'title', // quiz title
        'description', // quiz description
        'question_format', // 'objective', 'theory', or 'mixed'
        'time_limit', // in minutes, nullable for no limit
        'start_time', // datetime when quiz starts
        'end_time', // datetime when quiz expires
        'points_per_question',
        'negative_marking',
        'negative_points_per_question',
    ];

    protected $casts = [
        'chunk_ids' => 'array',
        'start_time' => 'datetime',
        'end_time' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
