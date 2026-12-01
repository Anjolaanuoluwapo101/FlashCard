<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use App\Models\FileChunkQuestion;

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
        'allow_retake',
    ];

    // The stored hash must never be serialized to clients.
    protected $hidden = ['passcode'];

    protected $casts = [
        'chunk_ids' => 'array',
        'chunk_progress' => 'array',
        'start_time' => 'datetime',
        'end_time' => 'datetime',
        'allow_retake' => 'boolean',
    ];

    protected $appends = ['chunks'];

    /**
     * Chunks a list endpoint already loaded in bulk, so serializing many quizzes doesn't query per quiz.
     * A plain property is not part of toArray().
     */
    public ?\Illuminate\Support\Collection $preloadedChunks = null;

    public function getChunksAttribute()
    {
        if ($this->preloadedChunks !== null) {
            return $this->preloadedChunks;
        }

        return FileChunkQuestion::whereIn('id', $this->chunk_ids ?? [])
            ->orderByRaw('id ASC') // Assuming they want them in order of ID
            ->get(['id', 'summary']);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function studyBuddySessions()
    {
        return $this->hasMany(StudyBuddySession::class);
    }
}
