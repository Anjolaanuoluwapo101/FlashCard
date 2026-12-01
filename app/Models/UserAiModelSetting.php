<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class UserAiModelSetting extends Model
{
    use HasFactory;
    protected $fillable = ['user_id', 'ai_model_id', 'params'];
    // params may carry provider credentials; never serialize them to clients.
    protected $hidden = ['params'];
    protected $casts = [
        'params' => 'array',
    ];

    public function aiModel()
    {
        return $this->belongsTo(AiModel::class);
    }
}
