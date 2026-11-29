<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ModuleFile extends Model
{
    use HasFactory;

    protected $fillable = [
        'module_id',
        'file_type',
        'file_id',
    ];

    protected $casts = [
        'file_id' => 'integer',
    ];

    public function module()
    {
        return $this->belongsTo(Module::class);
    }
}
