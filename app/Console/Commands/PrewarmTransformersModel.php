<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Codewithkyrian\Transformers\Transformers;
use function Codewithkyrian\Transformers\Pipelines\pipeline;

class PrewarmTransformersModel extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'transformers:prewarm';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Download the distilbart-cnn-6-6 model into the persistent storage';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $this->info('Starting model pre-warming...');
        
        $cacheDir = storage_path('app/models/transformers');
        
        Transformers::setup()
            ->setCacheDir($cacheDir);
        
        $this->info("Cache directory set to: $cacheDir");
        
        try {
            $this->info('Initializing summarization pipeline (this will download ~280MB on the first run)...');
            
            // This triggers the download
            pipeline('summarization', 'Xenova/distilbart-cnn-6-6');
            
            $this->info('Model successfully downloaded and initialized.');
        } catch (\Exception $e) {
            $this->error('Failed to download model: ' . $e->getMessage());
            return 1;
        }

        return 0;
    }
}
