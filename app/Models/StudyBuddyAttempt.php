<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StudyBuddyAttempt extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'session_id',
        'quiz_id',
        'question_id',
        'answer',
        'is_correct',
        'similarity',
        'mode',
    ];

    protected $casts = [
        'is_correct' => 'boolean',
        'similarity' => 'float',
    ];

    // Relationships
    public function user()
    {
        return $this->belongsTo(User::class);
    }
    public function session()
    {
        return $this->belongsTo(StudyBuddySession::class, 'session_id');
    }
    public function quiz()
    {
        return $this->belongsTo(Quiz::class);
    }
}
