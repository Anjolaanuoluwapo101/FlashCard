<?php

namespace App\Services;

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
     * @param string $filePath The path to the DOCX file.
     * @return string The extracted text content.
     * @throws \Exception If the file cannot be parsed.
     */

    public function extractText(string $filePath): string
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
            throw new \Exception("Could not read document.xml from DOCX file: {$filePath}");
        }

        // Close the zip archive to avoid memory leaks
        $this->zip->close();

        $xmlContent = strip_tags($xmlContent, '<w:p><w:r><w:t>');
        $xmlContent = preg_replace('/<w:p[^>]*>/', "\n", $xmlContent); // Replace paragraph tags with new lines
        $xmlContent = preg_replace('/<w:r[^>]*>/', '', $xmlContent); // Remove run tags
        $xmlContent = preg_replace('/<w:t[^>]*>(.*?)<\/w:t>/', '$1', $xmlContent); // Extract text from text tags
        $xmlContent = preg_replace('/<[^>]+>/', '', $xmlContent); // Remove any remaining tags
        $xmlContent = preg_replace('/\n+/', "\n", $xmlContent); // Normalize new lines
        $xmlContent = preg_replace('/\s+/', ' ', $xmlContent); // Normalize multiple spaces
        $text .= $xmlContent;

        // $xml = simplexml_load_string($xmlContent);
        // $namespaces = $xml->getNamespaces(true);
        // $body = $xml->children($namespaces['w'])->body;

        // foreach ($body->p as $paragraph) {
        //     $text .= (string)$paragraph . "\n";
        // }

        // $this->zip->close();

        return trim($text);
    }
}
