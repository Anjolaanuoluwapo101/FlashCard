<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Drawing extends Model
{
    protected $fillable = [
        'user_id',
        'file_key',
        'page_index',
        'paths',
    ];

    protected $casts = [
        'paths' => 'array',
    ];
}
