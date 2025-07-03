<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AiModel extends Model
{
    use HasFactory;
    protected $fillable = ['name', 'component_name', 'required_params'];
    protected $casts = [
        'required_params' => 'array',
    ];
}
