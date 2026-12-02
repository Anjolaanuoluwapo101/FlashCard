<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AiModel extends Model
{
    use HasFactory;

    /** The one declared param that is a credential: stored encrypted, never sent to the browser. */
    public const SECRET_PARAM = 'api_key';

    /** Which backend provider serves each model entry. Entries not listed here have no backend. */
    private const PROVIDER_BY_COMPONENT = [
        'GeminiAPI' => 'gemini',
        'OpenAIApiComponent' => 'openai',
    ];

    protected $fillable = ['name', 'component_name', 'required_params'];
    protected $casts = [
        'required_params' => 'array',
    ];

    public function provider(): ?string
    {
        return self::PROVIDER_BY_COMPONENT[$this->component_name] ?? null;
    }

    /**
     * Older seeds stored the list JSON-encoded twice, so it can come back as a string.
     *
     * @return list<string>
     */
    public function paramKeys(): array
    {
        $keys = $this->required_params;
        if (is_string($keys)) {
            $keys = json_decode($keys, true);
        }

        return is_array($keys) ? array_values($keys) : [];
    }
}
