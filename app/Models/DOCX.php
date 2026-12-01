<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Support\Facades\Storage;

class DOCX extends Model
{
    protected $table = 'docx';

    protected $fillable = [
        'user_id',
        'unique_name',
        'original_name',
        'mime_type',
        'size',
        'hash',
        'stored_text_file_path',
        'stored_pdf_file_path', // Path to the converted PDF
        'position',
    ];

    protected function storedPdfFilePath(): Attribute
    {
        return Attribute::make(
            get: fn($value) => $value ? Storage::disk('s3')->url($value) : null
        );
    }

    /**
     * Retrieves all the chunk records associated with this file, which are records
     * of text chunks of the file that have been processed by the AI for generating
     * questions. The chunks are retrieved in their original order, so the first
     * chunk will start at position 0, and subsequent chunks will start at the
     * position after the end of the previous chunk.
     *
     * @return \Illuminate\Database\Eloquent\Relations\HasMany
     */
    public function fileChunkQuestions()
    {
        return $this->hasMany(\App\Models\FileChunkQuestion::class, 'file_id', 'id')
            ->where('file_type', self::class);
    }
}
