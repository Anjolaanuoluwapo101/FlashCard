<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;
use Smalot\PdfParser\Parser;

class PDFReader
{
    protected Parser $parser;

    public function __construct()
    {
        $this->parser = new Parser();
    }

    /**
     * Extract text content from a PDF file.
     *
     * @param string $filePath The path to the PDF file (relative to disk root).
     * @param string|null $disk The storage disk to use (default: 'private').
     * @return string The extracted text content.
     * @throws \Exception If the file cannot be parsed.
     */
    public function extractText(string $filePath, ?string $disk = 'local'): string
    {
        if (!file_exists($filePath)) {
            throw new \Exception("File not found: {$filePath}");
        }
        $pdf = $this->parser->parseFile($filePath);
        return $pdf->getText();
    }
}
