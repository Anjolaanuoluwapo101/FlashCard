<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class QuizAttempt extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'quiz_id',
        'status',
        'submitted_at',
        'total_score',
        'objective_score',
        'theory_score',
        'grading_status',
        'graded_at',
    ];

    protected $casts = [
        'total_score' => 'decimal:2',
        'objective_score' => 'decimal:2',
        'theory_score' => 'decimal:2',
        'submitted_at' => 'datetime',
        'graded_at' => 'datetime',
    ];

    // Relationships
    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function quiz()
    {
        return $this->belongsTo(Quiz::class);
    }

    public function quizResponses()
    {
        return $this->hasMany(QuizResponse::class);
    }
}
