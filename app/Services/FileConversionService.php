<?php

namespace App\Services;

use GuzzleHttp\Client;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Throwable;

class FileConversionService
{
    private const REQUEST_TIMEOUT = 60;
    private const CONNECT_TIMEOUT = 5;

    protected $client;
    protected $serviceBaseUrl;

    public function __construct()
    {
        $this->client = new Client(['timeout' => self::REQUEST_TIMEOUT, 'connect_timeout' => self::CONNECT_TIMEOUT]);
        $this->serviceBaseUrl = config('services.file_conversion.base_url');
    }

    /**
     * Ping the microservice until it's ready.
     */
    public function waitForServiceReady($pingPath = '/ping.php', $maxAttempts = 10, $interval = 2)
    {
        $pingUrl = rtrim($this->serviceBaseUrl, '/') . $pingPath;
        for ($i = 0; $i < $maxAttempts; $i++) {
            try {
                $response = $this->client->get($pingUrl, ['timeout' => 5]);
                $data = json_decode($response->getBody(), true);
                if (isset($data['ready']) && $data['ready'] == 1) {
                    return true;
                }
            } catch (\Exception $e) {
                // Ignore and retry
            }
            sleep($interval);
        }
        return false;
    }

    /**
     * Upload a file for conversion and poll for the result.
     * Returns the path to the downloaded PDF or null on failure.
     */
    public function convertToPdf($file, $originalName)
    {
        try {
            return $this->doConvert($file, $originalName);
        } catch (Throwable $e) {
            Log::error('PDF conversion failed', ['error' => $e->getMessage()]);
            return null;
        }
    }

    /**
     * Convert a file that already sits in storage. Returns the stored PDF path or null on failure.
     */
    public function convertStoredToPdf(string $storagePath, string $originalName): ?string
    {
        $stream = Storage::readStream($storagePath);
        if (!$stream) {
            Log::error('Conversion input missing from storage', ['path' => $storagePath]);
            return null;
        }

        $tmp = tempnam(sys_get_temp_dir(), 'conv_');
        try {
            $out = fopen($tmp, 'w');
            stream_copy_to_stream($stream, $out);
            fclose($out);

            return $this->convertToPdf(new \SplFileInfo($tmp), $originalName);
        } finally {
            if (is_resource($stream)) {
                fclose($stream);
            }
            @unlink($tmp);
        }
    }

    private function doConvert($file, $originalName)
    {
        if (!$this->serviceBaseUrl) {
            Log::warning('File conversion skipped: FILE_CONVERSION_BASE_URL is not configured');
            return null;
        }
        Log::info('Starting PDF conversion', ['originalName' => $originalName]);
        // Wait for service to be ready
        if (!$this->waitForServiceReady()) {
            Log::error('File conversion service not ready');
            return null;
        }
        Log::info('Service ready, uploading file', ['originalName' => $originalName]);
        // Upload file as 'document'
        $response = $this->client->post($this->serviceBaseUrl . '/index.php', [
            'multipart' => [
                [
                    'name'     => 'document',
                    'contents' => fopen($file->getRealPath(), 'r'),
                    'filename' => $originalName,
                ],
            ],
        ]);
        $data = json_decode($response->getBody(), true);
        Log::info('Upload response received');
        if (!isset($data['status_url']) || !isset($data['file_url'])) {
            Log::error('Invalid response from conversion service', ['response' => $data]);
            return null;
        }
        $statusUrl = $this->serviceBaseUrl . '/' . ltrim($data['status_url']);
        $fileUrl = $this->serviceBaseUrl . '/' . ltrim($data['file_url']);
        // Poll for status
        $maxAttempts = 24;
        $interval = 5;
        for ($i = 0; $i < $maxAttempts; $i++) {
            try {
                $statusResponse = $this->client->get($statusUrl, ['timeout' => 30]);
                $statusResponse = trim((string)$statusResponse->getBody());
                $statusResponse = json_decode($statusResponse, true);
                Log::info('Polling status', ['attempt' => $i + 1, 'status' => $statusResponse]);
                if ($statusResponse['status'] === 'done') {
                    Log::info('Conversion done, downloading PDF', ['fileUrl' => $fileUrl]);
                    // Download the PDF
                    $pdfContent = $this->client->get($fileUrl)->getBody()->getContents();
                    $uniqueName = uniqid('converted_', true) . '.pdf';
                    $storagePath = 'originals/' . $uniqueName;
                    Storage::put($storagePath, $pdfContent);
                    Log::info('PDF stored', ['storagePath' => $storagePath]);
                    return $storagePath;
                }
            } catch (\Exception $e) {
                Log::warning('Polling error', ['attempt' => $i + 1, 'error' => $e->getMessage()]);
            }
            sleep($interval);
        }
        Log::error('PDF conversion timed out');
        return null;
    }
}
