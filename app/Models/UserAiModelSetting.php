<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class UserAiModelSetting extends Model
{
    use HasFactory;
    protected $fillable = ['user_id', 'ai_model_id', 'params', 'api_key', 'is_active'];
    // Credentials never leave the server; the UI only learns whether a key is set.
    protected $hidden = ['params', 'api_key'];
    protected $casts = [
        'params' => 'array',
        'api_key' => 'encrypted',
        'is_active' => 'boolean',
    ];

    public function aiModel()
    {
        return $this->belongsTo(AiModel::class);
    }
}
