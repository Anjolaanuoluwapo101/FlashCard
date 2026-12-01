<?php

namespace App\Factories;

use App\Models\PDF;
use App\Models\PPT;
use App\Models\PPTX;
use App\Models\DOC;
use App\Models\DOCX;

class FileModelFinder
{
    /**
     * Search all file models for a given hash and return the first found instance.
     *
     * @param string $hash
     * @param int $userId Only files owned by this user are considered, so one user can never resolve another's file.
     * @return \Illuminate\Database\Eloquent\Model|null
     */
    public function findByHash(string $hash, int $userId)
    {
        $models = [
            PDF::class,
            PPT::class,
            PPTX::class,
            DOC::class,
            DOCX::class,
        ];
        foreach ($models as $modelClass) {
            $instance = $modelClass::where('hash', $hash)->where('user_id', $userId)->first();
            if ($instance) {
                return $instance;
            }
        }
        return null;
    }
}
