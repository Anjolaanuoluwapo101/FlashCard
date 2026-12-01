<?php

namespace Tests\Fakes;

use App\Services\PDFReader;

/**
 * Returns fixed text so tests can upload placeholder PDFs without the real parser.
 */
class FakePDFReader extends PDFReader
{
    public function extractText(string $filePath, ?string $disk = null): string
    {
        return 'Fake extracted text.';
    }
}
