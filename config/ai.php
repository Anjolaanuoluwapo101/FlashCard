<?php

return [
    /*
    |--------------------------------------------------------------------------
    | AI Service Provider
    |--------------------------------------------------------------------------
    |
    | This configuration determines which AI service provider is used by the
    | application. Supported: 'meta', 'deepseek'
    |
    */
    'default' => env('AI_PROVIDER', 'meta'),

    /*
    |--------------------------------------------------------------------------
    | Provider Configurations
    |--------------------------------------------------------------------------
    |
    | Configuration for each AI service provider.
    |
    */
    'providers' => [
        'meta' => [
            'api_key' => env('META_AI_API_KEY'),
        ],
        'deepseek' => [
            'api_key' => env('DEEPSEEK_API_KEY'),
            'base_url' => env('DEEPSEEK_API_BASE_URL', 'https://api.deepseek.com/v1'),
            'model' => env('DEEPSEEK_MODEL', 'deepseek-chat'),
        ],
    ],
];
