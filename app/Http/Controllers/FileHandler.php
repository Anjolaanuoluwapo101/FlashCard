<?php

namespace App\Http\Controllers;

use App\Http\Requests\FileUploadRequest;
use App\Http\Requests\FileRequest;
use App\Factories\FileModelFinder;
use App\Models\PDF;
use App\Models\PPT;
use App\Models\PPTX;
use App\Models\DOC;
use App\Models\DOCX;
use App\Services\PDFReader;
use App\Services\PPTXReader;
use App\Services\DOCXReader;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use App\Services\TextFileChunkReader;
use App\Services\ChunkQuestionGeneratorService;
use App\Factories\FileModelFactorpdy;
use App\Models\FileChunkQuestion;
use Pest\Mutate\Support\FileFinder;

class FileHandler extends Controller
{
    protected $chunk;
    protected PDFReader $pdfReader;
    protected PPTXReader $pptxReader;
    protected DOCXReader $docxReader;
    protected TextFileChunkReader $textFileChunkReader;
    protected ChunkQuestionGeneratorService $chunkQuestionGenerator;
    protected FileModelFinder $fileModelFinder;

    /**
     * FileHandler constructor.
     *
     * @param PDFReader $pdfReader
     * @param PPTXReader $pptxReader
     * @param DOCXReader $docxReader
     * @param TextFileChunkReader $textFileChunkReader
     */

    public function __construct(PDFReader $pdfReader, PPTXReader $pptxReader, DOCXReader $docxReader, TextFileChunkReader $textFileChunkReader, ChunkQuestionGeneratorService $chunkQuestionGenerator, FileModelFinder $fileModelFinder)
    {
        // Initialize the PDF and PPTX readers
        $this->pptxReader = $pptxReader;
        // Inject the PDF reader dependency
        $this->pdfReader = $pdfReader;
        // Inject the DOCX reader dependency
        $this->docxReader = $docxReader;
        // Inject the TextFileChunkReader dependency
        $this->textFileChunkReader = $textFileChunkReader;
        // Inject the ChunkQuestionGeneratorService dependency
        $this->chunkQuestionGenerator = $chunkQuestionGenerator;
        // Inject the FileModelFinder dependency
        $this->fileModelFinder = $fileModelFinder;
    }

    public function upload(FileUploadRequest $request): JsonResponse
    {
        $user = $request->user();
        // Confirm if files were uploaded
        $files = $request->allFiles()['files'];

        $results = [];

        foreach ($files as $file) {
            $fileContentHash = md5_file($file->getRealPath());
            $metadataHash = md5($file->getSize() . $file->getMimeType() . $fileContentHash);

            $extension = strtolower($file->getClientOriginalExtension());

            // Check if file already processed
            switch ($extension) {
                case 'pdf':
                    $existing = PDF::where('hash', $metadataHash)->first();
                    if ($existing) {
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File already processed.',
                            'text_file_path' => Storage::url($existing->stored_text_file_path),
                        ];
                        // Check if there are chunks available
                        $this->chunk = $this->textFileChunkReader->readChunk($existing);
                        if ($this->chunk) {
                            $results[] = [
                                'chunk' => $this->chunk,
                                'message' => 'Next chunk available.',
                            ];
                        } else {
                            $results[] = [
                                'file' => $file->getClientOriginalName(),
                                'message' => 'No chunks available.',
                            ];
                        }
                        continue 2;
                    }
                    break;
                case 'pptx':
                    $existing = PPTX::where('hash', $metadataHash)->first();
                    if ($existing) {
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File already processed.',
                            'text_file_path' => Storage::url($existing->stored_text_file_path),
                        ];
                        continue 2;
                    }
                    break;
                case 'ppt':
                    $existing = PPT::where('hash', $metadataHash)->first();
                    if ($existing) {
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File already processed.',
                            'text_file_path' => Storage::url($existing->stored_text_file_path),
                        ];
                        continue 2;
                    }
                    break;
                case 'doc':
                    $existing = DOC::where('hash', $metadataHash)->first();
                    if ($existing) {
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File already processed.',
                            'text_file_path' => Storage::url($existing->stored_text_file_path),
                        ];
                        continue 2;
                    }
                    break;
                case 'docx':
                    $existing = DOCX::where('hash', $metadataHash)->first();
                    if ($existing) {
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File already processed.',
                            'text_file_path' => Storage::url($existing->stored_text_file_path),
                        ];
                        continue 2;
                    }
                    break;
                default:
                    $results[] = [
                        'file' => $file->getClientOriginalName(),
                        'message' => 'Unsupported file type.',
                    ];
                    continue 2;
            }

            $tempPath = $file->getPathname();

            try {
                switch ($extension) {
                    case 'pdf':
                        $text = $this->pdfReader->extractText($tempPath);
                        $uniqueName = Str::uuid()->toString() . '.txt';
                        $textFilePath = 'processed_texts/' . $uniqueName;
                        Storage::disk('local')->put($textFilePath, $text);
                        PDF::create([
                            'user_id' => $user->id,
                            'unique_name' => $uniqueName,
                            'original_name' => $file->getClientOriginalName(),
                            'mime_type' => $file->getMimeType(),
                            'size' => $file->getSize(),
                            'hash' => $metadataHash,
                            'stored_text_file_path' => $textFilePath,
                            'position' => 0,
                        ]);
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File processed successfully.',
                            'text_file_path' => Storage::url($textFilePath),
                        ]; 
                        Storage::disk('local')->delete($tempPath);
                        break;
                    case 'pptx':
                        $text = $this->pptxReader->extractText($tempPath);
                        $uniqueName = Str::uuid()->toString() . '.txt';
                        $textFilePath = 'processed_texts/' . $uniqueName;
                        Storage::disk('local')->put($textFilePath, $text);
                        PPTX::create([
                            'user_id' => $user->id,
                            'unique_name' => $uniqueName,
                            'original_name' => $file->getClientOriginalName(),
                            'mime_type' => $file->getMimeType(),
                            'size' => $file->getSize(),
                            'hash' => $metadataHash,
                            'stored_text_file_path' => $textFilePath,
                            'position' => 0,
                        ]);
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File processed successfully.',
                            'text_file_path' => Storage::url($textFilePath),
                        ]; 
                        Storage::disk('local')->delete($tempPath);
                        break;
                    case 'ppt':
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'PPT file processing not implemented yet.',
                        ]; 
                        Storage::delete($tempPath);
                        break;
                    case 'doc':
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'DOC file processing not implemented yet.',
                        ]; 
                        Storage::delete($tempPath);
                        break;
                    case 'docx':
                        $text = $this->docxReader->extractText($tempPath);
                        $uniqueName = Str::uuid()->toString() . '.txt';
                        $textFilePath = 'processed_texts/' . $uniqueName;
                        Storage::disk('local')->put($textFilePath, $text);
                        DOCX::create([
                            'user_id' => $user->id,
                            'unique_name' => $uniqueName,
                            'original_name' => $file->getClientOriginalName(),
                            'mime_type' => $file->getMimeType(),
                            'size' => $file->getSize(),
                            'hash' => $metadataHash,
                            'stored_text_file_path' => $textFilePath,
                            'position' => 0,
                        ]);
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File processed successfully.',
                            'text_file_path' => Storage::url($textFilePath),
                        ]; 
                        Storage::disk('local')->delete($tempPath);
                        break;
                    default:
                        $results[] = [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File type processing not implemented yet.',
                        ]; 
                        Storage::delete($tempPath);
                        break;
                }
            } catch (\Exception $e) {
                Storage::delete($tempPath);
                $results[] = [
                    'file' => $file->getClientOriginalName(),
                    'message' => 'Error processing file: ' . $e->getMessage(),
                ];
            }
        }

        return response()->json(['results' => $results]);
    }



    public function getQuestions(FileRequest $request)
    {
        $format = $request->input('format', 'objective'); // or 'theory'
        $hashID = $request->input('hash');
        $startPosition = $request->input('start_position', 0); //not in use
        $chunkSize = $request->input('chunk_size',500); // Accept chunk size from request

        $modelInstance = $this->fileModelFinder->findByHash($hashID);
        if (!$modelInstance) {
            return response()->json([ 'code' => 7, 'message' => 'File not found.'], 404);
        }

        $record = $this->chunkQuestionGenerator->findOrCreateChunkAndGenerateQuestions($modelInstance, $format, $startPosition, $chunkSize);

        if ($record == null) {
            return response()->json([ 'code' => 5, 'message' => 'No More Chunks'],404);
        }

        if($record == '</>'){
            return response()->json([ 'code' => 3, 'message' => 'Next Chunk Could Not Be Created'], 404);
        }

        return response()->json([
            'chunk' => [
                'start' => $record->start_position,
                'stop' => $record->stop_position,
                'questions' => $format === 'objective' ? $record->objectiveQuestions : $record->theoryQuestions,
                'format' => $record->format,
            ]
        ],200);
    }
}
