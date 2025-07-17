<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;
use PhpOffice\PhpPresentation\Shape\RichText;
use PhpOffice\PhpPresentation\IOFactory;

class PPTXReader
{

    /**
     * Extract text content from a PPTX file.
     *
     * @param string $filePath The path to the PPTX file (relative to disk root).
     * @param string|null $disk The storage disk to use (default: 'private').
     * @return string The extracted text content.
     * @throws \Exception If the file cannot be parsed.
     */
    public function extractText(string $filePath, ?string $disk = 'local'): string
    {
        if (!file_exists($filePath)) {
            throw new \Exception("File not found: {$filePath}");
        }
        $presentation = \PhpOffice\PhpPresentation\IOFactory::load($filePath);
        $text = '';
        foreach ($presentation->getAllSlides() as $slide) {
            foreach ($slide->getShapeCollection() as $shape) {
                if ($shape instanceof \PhpOffice\PhpPresentation\Shape\RichText) {
                    $text .= $shape->getPlainText() . "\n";
                }
            }
        }
        return trim($text);
    }
}
