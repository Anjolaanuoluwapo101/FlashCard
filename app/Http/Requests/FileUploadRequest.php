<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class FileUploadRequest extends FormRequest
{
    public function authorize()
    {
        return true;
    }

    public function rules()
    {
        $maxFiles = (int) config('app.max_files_per_upload', 2);
        $maxSize = (int) config('app.max_file_size_mb', 5) * 1024; // KB

        return [
            'files' => 'required|array|min:1|max:' . $maxFiles,
            'files.*' => 'required|file|mimes:pdf,pptx,docx|max:' . $maxSize,
            'module_id' => 'nullable|exists:modules,id',
        ];
    }

    public function messages()
    {
        $maxFiles = (int) config('app.max_files_per_upload', 2);
        $maxSize = (int) config('app.max_file_size_mb', 5);

        return [
            'files.min' => 'Please select at least one file to upload.',
            'files.required' => 'Please select at least one file to upload.',
            'files.array' => 'Invalid file selection.',
            'files.max' => 'You can upload a maximum of ' . $maxFiles . ' files at a time.',
            'files.*.required' => 'A file is required.',
            'files.*.file' => 'The uploaded item must be a file.',
            'files.*.mimes' => 'Only PDF, PPTX, and DOCX files are allowed.',
            'files.*.max' => 'Each file must not exceed ' . $maxSize . 'MB.',
            'module_id.exists' => 'The selected module does not exist.',
        ];
    }
}
