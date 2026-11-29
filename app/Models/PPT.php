<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Support\Facades\Storage;

class PPT extends Model
{
    protected $table = 'ppts';

    protected $fillable = [
        'user_id',
        'unique_name',
        'original_name',
        'mime_type',
        'size',
        'hash',
        'stored_text_file_path',
        'stored_pdf_file_path',
        'position',
    ];

    protected function storedPdfFilePath(): Attribute
    {
        return Attribute::make(
            get: fn($value) => $value ? Storage::disk('s3')->url($value) : null
        );
    }

    public function fileChunkQuestions()
    {
        return $this->hasMany(\App\Models\FileChunkQuestion::class, 'file_id', 'id')
            ->where('file_type', self::class);
    }
}
