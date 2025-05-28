<?php

namespace App\Factories;

use App\Models\PDF;
use App\Models\PPT;
use App\Models\PPTX;
use App\Models\DOC;
use App\Models\DOCX;

class FileModelFactory
{
    /**
     * Returns the fully qualified model class name based on the file type string.
     *
     * @param string $type
     * @return string|null
     */
    public static function getModelClass(string $type): ?string
    {
        switch (strtolower($type)) {
            case 'pdf':
                return PDF::class;
            case 'ppt':
                return PPT::class;
            case 'pptx':
                return PPTX::class;
            case 'doc':
                return DOC::class;
            case 'docx':
                return DOCX::class;
            default:
                return null;
        }
    }
}
