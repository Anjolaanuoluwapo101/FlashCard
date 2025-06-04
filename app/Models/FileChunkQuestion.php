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

    /**
     * Retrieve the text for this chunk using the file model and chunk positions.
     * Uses file_type, file_id, file_hash, start_position, and stop_position.
     * Reads directly from the file at storage_text_file_path.
     * @return string|null
     */
    public function getChunkText()
    {
        $fileType = $this->file_type;
        $fileId = $this->file_id;
        $fileHash = $this->file_hash;
        $start = $this->start_position;
        $stop = $this->stop_position;

        // Find the file model instance by id and hash for extra safety
        $fileModel = app($fileType)::where('id', $fileId)
            ->where('hash', $fileHash)
            ->first();
        if (!$fileModel || !isset($fileModel->storage_text_file_path)) {
            return null;
        }

        $filePath = $fileModel->storage_text_file_path;
        //get the actual file path
        $filePath = storage_path('app/private/' . $filePath);
        if (!file_exists($filePath)) {
            return null;
        }

        // Read the file content and extract the chunk
        $handle = fopen($filePath, 'r');
        if (!$handle) {
            return null;
        }
        // Seek to start position
        fseek($handle, $start);
        $length = $stop - $start;
        $chunk = fread($handle, $length);
        fclose($handle);
        return $chunk !== false ? $chunk : null;
    }
}
