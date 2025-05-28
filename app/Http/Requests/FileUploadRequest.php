<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class FileUploadRequest extends FormRequest
{
    public function authorize()
    {
        return true; // Adjust authorization logic as needed
    }

    public function rules()
    {
        return [
            'files.*' => 'required|file|mimes:pdf,ppt,pptx,doc,docx|max:10240', // max 10MB
        ];
    }

    public function messages()
    {
        return [
            'file.required' => 'A file is required.',
            'file.file' => 'The uploaded item must be a file.',
            'file.mimes' => 'Only PDF, PPT, PPTX, DOC, and DOCX files are allowed.',
            'file.max' => 'The file size must not exceed 10MB.',
        ];
    }
}
