<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;


class PPTX extends Model
{
    protected $table = 'pptxs';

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


    public function fileChunkQuestions()
    {
        return $this->hasMany(\App\Models\FileChunkQuestion::class, 'file_id', 'id')
            ->where('file_type', self::class);
    }
}
