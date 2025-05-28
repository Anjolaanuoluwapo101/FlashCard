<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class FileRequest extends FormRequest
{
    public function authorize()
    {
        return true; // Adjust authorization logic as needed
    }

    public function rules()
    {
        return [
            // 'files.*' => 'required|file|mimes:pdf,ppt,pptx,doc,docx|max:10240', // max 10MB
            'hash' => 'required|string', // Assuming SHA-256 hash
            'format' => 'required|string|in:objective,theory', // 'objective' or 'theory'
            'start_position' => 'integer|min:0',
        ];
    }

    public function messages()
    {
        return [
            'hash.string' => 'The hash must be a valid string.',
            'format.required' => 'The format is required.',
            'format.string' => 'The format must be a valid string.',
            'format.in' => 'The format must be either "objective" or "theory".',
            'start_position.integer' => 'The start position must be an integer.',
            'start_position.min' => 'The start position must be at least 0.',
        ];
    }
}
