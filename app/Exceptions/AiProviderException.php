<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * A provider call that came back with an HTTP error, keeping the status so callers can tell
 * a transient failure (worth retrying) from a permanent one (bad key, bad request).
 */
class AiProviderException extends RuntimeException
{
    private const RETRYABLE_STATUSES = [408, 425, 429];
    private const SERVER_ERROR_FLOOR = 500;

    public function __construct(string $provider, public readonly int $status)
    {
        parent::__construct("{$provider} API request failed with status {$status}");
    }

    public function isRetryable(): bool
    {
        return in_array($this->status, self::RETRYABLE_STATUSES, true) || $this->status >= self::SERVER_ERROR_FLOOR;
    }
}
