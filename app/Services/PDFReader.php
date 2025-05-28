<?php

namespace App\Services;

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
     * @param string $filePath The path to the PDF file.
     * @return string The extracted text content.
     * @throws \Exception If the file cannot be parsed.
     */
    public function extractText(string $filePath): string
    {
        if (!file_exists($filePath)) {
            throw new \Exception("File not found: {$filePath}");
        }

        $pdf = $this->parser->parseFile($filePath);
        $text = $pdf->getText();

        return $text;
    }
}
