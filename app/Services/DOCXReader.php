<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;

class DOCXReader
{
    protected $zip;

    public function __construct()
    {
        $this->zip = new \ZipArchive();
    }

    /**
     * Extract text content from a DOCX file.
     *
     * @param string $filePath The path to the DOCX file (relative to disk root).
     * @param string|null $disk The storage disk to use (default: 'private').
     * @return string The extracted text content.
     * @throws \Exception If the file cannot be parsed.
     */
    public function extractText(string $filePath, ?string $disk = 'local'): string
    {
        if (!file_exists($filePath)) {
            throw new \Exception("File not found: {$filePath}");
        }
        if ($this->zip->open($filePath) !== true) {
            throw new \Exception("Could not open DOCX file: {$filePath}");
        }
        $text = '';
        $xmlContent = $this->zip->getFromName('word/document.xml');
        if ($xmlContent === false) {
            $this->zip->close();
            throw new \Exception("Could not read document.xml from DOCX file: {$filePath}");
        }
        $this->zip->close();
        $xmlContent = strip_tags($xmlContent, '<w:p><w:r><w:t>');
        $xmlContent = preg_replace('/<w:p[^>]*>/', "\n", $xmlContent);
        $xmlContent = preg_replace('/<w:r[^>]*>/', '', $xmlContent);
        $xmlContent = preg_replace('/<w:t[^>]*>(.*?)<\/w:t>/', '$1', $xmlContent);
        $xmlContent = preg_replace('/<[^>]+>/', '', $xmlContent);
        $xmlContent = preg_replace('/\n+/', "\n", $xmlContent);
        $xmlContent = preg_replace('/\s+/', ' ', $xmlContent);
        $text .= $xmlContent;
        return $text;
    }
}
