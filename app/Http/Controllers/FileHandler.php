<?php

namespace App\Http\Controllers;

use App\Http\Requests\FileUploadRequest;
use App\Http\Requests\FileRequest;
use App\Factories\FileModelFinder;
use App\Models\Module;
use App\Models\ModuleFile;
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
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use App\Services\FileConversionService;

class FileHandler extends Controller
{
    // Short names stored on ModuleFile::file_type; ppt/doc are not processed so cannot be attached.
    private const MODULE_FILE_TYPES = ['pdf', 'pptx', 'docx'];

    private const CHUNKABLE_FILE_MODELS = [
        PDF::class,
        PPT::class,
        PPTX::class,
        DOC::class,
        DOCX::class,
    ];

    protected $chunk;
    protected PDFReader $pdfReader;
    protected PPTXReader $pptxReader;
    protected DOCXReader $docxReader;
    protected TextFileChunkReader $textFileChunkReader;
    protected ChunkQuestionGeneratorService $chunkQuestionGenerator;
    protected FileModelFinder $fileModelFinder;
    protected FileConversionService $fileConversionService;

    /**
     * FileHandler constructor.
     *
     * @param PDFReader $pdfReader
     * @param PPTXReader $pptxReader
     * @param DOCXReader $docxReader
     * @param TextFileChunkReader $textFileChunkReader
     */

    public function __construct(PDFReader $pdfReader, PPTXReader $pptxReader, DOCXReader $docxReader, TextFileChunkReader $textFileChunkReader, ChunkQuestionGeneratorService $chunkQuestionGenerator, FileModelFinder $fileModelFinder, FileConversionService $fileConversionService)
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
        $this->fileConversionService = $fileConversionService;
    }

    public function upload(FileUploadRequest $request): JsonResponse|int
    {
        $user = $request->user();

        set_time_limit(0);

        // Confirm if files were uploaded
        $files = $request->allFiles()['files'];
        if (empty($files)) {
            return response()->json(['error' => 'No files uploaded'], 400);
        }

        // Reject a foreign module up front so nothing is processed or stored for it.
        $module = null;
        if ($request->filled('module_id')) {
            $module = Module::where('id', $request->input('module_id'))
                ->where('user_id', $user->id)
                ->first();
            if (!$module) {
                return response()->json(['error' => 'Module not found'], 403);
            }
        }

        $results = [];

        foreach ($files as $index => $file) {

            $fileContentHash = md5_file($file->getRealPath());
            $metadataHash = md5($file->getSize() . $file->getMimeType() . $fileContentHash);

            $extension = strtolower($file->getClientOriginalExtension());
            $results[$index]['file_type'] = $extension; // Add file type to results

            // Check if file already processed
            try {
                switch ($extension) {
                    case 'pdf':
                        $existing = PDF::where('hash', $metadataHash)->where('user_id', $user->id)->first();
                        if ($existing) {
                            $results[$index] += [
                                'file' => $file->getClientOriginalName(),
                                'message' => 'File already processed.',
                                // 'text_file_path' => Storage::url($existing->stored_text_file_path),
                                'existing' => $existing,
                            ];
                            // Check if there are chunks available
                            $this->chunk = $this->textFileChunkReader->readChunk($existing);
                            if ($this->chunk) {
                                $results[$index] += [
                                    'chunk' => $this->chunk,
                                    'message' => 'Next chunk available.',
                                ];
                            } else {
                                $results[$index] += [
                                    'file' => $file->getClientOriginalName(),
                                    'message' => 'No chunks available.',
                                ];
                            }
                            continue 2;
                        }
                        break;
                    case 'pptx':
                        $existing = PPTX::where('hash', $metadataHash)->where('user_id', $user->id)->first();
                        if ($existing) {
                            $results[$index] += [
                                'file' => $file->getClientOriginalName(),
                                'message' => 'File already processed.',
                                // 'text_file_path' => Storage::url($existing->stored_text_file_path),
                                'existing' => $existing,
                            ];
                            continue 2;
                        }
                        break;
                    case 'ppt':
                        $existing = PPT::where('hash', $metadataHash)->where('user_id', $user->id)->first();
                        if ($existing) {
                            $results[$index] += [
                                'file' => $file->getClientOriginalName(),
                                'message' => 'File already processed.',
                                // 'text_file_path' => Storage::url($existing->stored_text_file_path),
                                'existing' => $existing,
                            ];
                            continue 2;
                        }
                        break;
                    case 'doc':
                        $existing = DOC::where('hash', $metadataHash)->where('user_id', $user->id)->first();
                        if ($existing) {
                            $results[$index] += [
                                'file' => $file->getClientOriginalName(),
                                'message' => 'File already processed.',
                                // 'text_file_path' => Storage::url($existing->stored_text_file_path),
                                'existing' => $existing,
                            ];
                            continue 2;
                        }
                        break;
                    case 'docx':
                        $existing = DOCX::where('hash', $metadataHash)->where('user_id', $user->id)->first();
                        if ($existing) {
                            $results[$index] += [
                                'file' => $file->getClientOriginalName(),
                                'message' => 'File already processed.',
                                // 'text_file_path' => Storage::url($existing->stored_text_file_path),
                                'existing' => $existing,
                            ];
                            continue 2;
                        }
                        break;
                    default:
                        $results[$index] += [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'Unsupported file type.',
                        ];
                        continue 2;
                }
            } catch (\Exception $e) {
                $results[$index] += [
                    'file' => $file->getClientOriginalName(),
                    'message' => 'Error checking existing file: ' . $e->getMessage(),
                ];
            }

            $tempPath = $file->getPathname();

            try {
                switch ($extension) {
                    case 'pdf':
                        // Store the original PDF
                        $pdfStoragePath = 'originals/' . Str::uuid()->toString() . '.pdf';
                        Storage::putFileAs('originals', $file, basename($pdfStoragePath));
                        $text = $this->pdfReader->extractText($tempPath);
                        $uniqueName = Str::uuid()->toString() . '.txt';
                        $textFilePath = 'processed_texts/' . $uniqueName;
                        Storage::put($textFilePath, $text);
                        $existing = PDF::create([
                            'user_id' => $user->id,
                            'unique_name' => $uniqueName,
                            'original_name' => $file->getClientOriginalName(),
                            'mime_type' => $file->getMimeType(),
                            'size' => $file->getSize(),
                            'hash' => $metadataHash,
                            'stored_text_file_path' => $textFilePath,
                            'stored_pdf_file_path' => $pdfStoragePath,
                            'position' => 0,
                        ]);
                        $results[$index] += [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File processed successfully.',
                            'text_file_path' => Storage::url($textFilePath),
                            'pdf_file_path' => Storage::url($pdfStoragePath),
                            'existing' => $existing,
                        ];
                        Storage::delete($tempPath);
                        break;
                    case 'pptx':
                        // Convert to PDF using the service
                        $convertedPdfPath = $this->fileConversionService->convertToPdf($file, $file->getClientOriginalName());
                        $text = $this->pptxReader->extractText($tempPath);
                        $uniqueName = Str::uuid()->toString() . '.txt';
                        $textFilePath = 'processed_texts/' . $uniqueName;
                        Storage::put($textFilePath, $text);
                        $existing = PPTX::create([
                            'user_id' => $user->id,
                            'unique_name' => $uniqueName,
                            'original_name' => $file->getClientOriginalName(),
                            'mime_type' => $file->getMimeType(),
                            'size' => $file->getSize(),
                            'hash' => $metadataHash,
                            'stored_text_file_path' => $textFilePath,
                            'stored_pdf_file_path' => $convertedPdfPath,
                            'position' => 0,
                        ]);
                        $results[$index] += [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File processed successfully.',
                            'text_file_path' => Storage::url($textFilePath),
                            'pdf_file_path' => $convertedPdfPath ? Storage::url($convertedPdfPath) : null,
                            'existing' => $existing,
                        ];
                        Storage::delete($tempPath);
                        break;
                    case 'docx':
                        // Convert to PDF using the service
                        $convertedPdfPath = $this->fileConversionService->convertToPdf($file, $file->getClientOriginalName());
                        $text = $this->docxReader->extractText($tempPath);
                        $uniqueName = Str::uuid()->toString() . '.txt';
                        $textFilePath = 'processed_texts/' . $uniqueName;
                        Storage::put($textFilePath, $text);
                        $existing = DOCX::create([
                            'user_id' => $user->id,
                            'unique_name' => $uniqueName,
                            'original_name' => $file->getClientOriginalName(),
                            'mime_type' => $file->getMimeType(),
                            'size' => $file->getSize(),
                            'hash' => $metadataHash,
                            'stored_text_file_path' => $textFilePath,
                            'stored_pdf_file_path' => $convertedPdfPath,
                            'position' => 0,
                        ]);
                        $results[$index] += [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File processed successfully.',
                            'text_file_path' => Storage::url($textFilePath),
                            'pdf_file_path' => $convertedPdfPath ? Storage::url($convertedPdfPath) : null,
                            'existing' => $existing,
                        ];
                        Storage::delete($tempPath);
                        break;
                    case 'ppt':
                        $results[$index] += [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'PPT file processing not implemented yet.',
                        ];
                        Storage::delete($tempPath);
                        break;
                    case 'doc':
                        $results[$index] += [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'DOC file processing not implemented yet.',
                        ];
                        Storage::delete($tempPath);
                        break;
                    default:
                        $results[$index] += [
                            'file' => $file->getClientOriginalName(),
                            'message' => 'File type processing not implemented yet.',
                        ];
                        Storage::delete($tempPath);
                        break;
                }
            } catch (\Exception $e) {
                Storage::delete($tempPath);
                $results[$index] += [
                    'file' => $file->getClientOriginalName(),
                    'message' => 'Error processing file: ' . $e->getMessage(),
                ];
            }
        }

        if ($module) {
            $this->attachResultsToModule($module, $results);
        }

        return response()->json(['results' => $results]);
    }

    /**
     * Link every processed or already-known file in the results to the module.
     * Done after the loop because duplicate hits leave it early.
     */
    private function attachResultsToModule(Module $module, array $results): void
    {
        foreach ($results as $result) {
            $fileType = $result['file_type'] ?? null;
            $existing = $result['existing'] ?? null;
            if (!$existing || !in_array($fileType, self::MODULE_FILE_TYPES, true)) {
                continue;
            }

            ModuleFile::firstOrCreate([
                'module_id' => $module->id,
                'file_type' => $fileType,
                'file_id' => $existing->id,
            ]);
        }
    }


    //Currently not in use.
    // public function getQuestions(FileRequest $request)
    // {
    //     $format = $request->input('format', 'objective'); // or 'theory'
    //     $hashID = $request->input('hash');
    //     $startPosition = $request->input('start_position', 0); //not in use
    //     $chunkSize = 1000; // fixed at 1000.

    //     $modelInstance = $this->fileModelFinder->findByHash($hashID);
    //     if (!$modelInstance) {
    //         return response()->json([ 'code' => 7, 'message' => 'File not found.'], 404);
    //     }

    //     $record = $this->chunkQuestionGenerator->findOrCreateChunkAndGenerateQuestions($modelInstance, $format, $startPosition, $chunkSize);

    //     if ($record == null) {
    //         return response()->json([ 'code' => 5, 'message' => 'No More Chunks'],404);
    //     }

    //     if($record == '</>'){
    //         return response()->json([ 'code' => 3, 'message' => 'Next Chunk Could Not Be Created'], 404);
    //     }

    //     return response()->json([
    //         'chunk' => [
    //             'start' => $record->start_position,
    //             'stop' => $record->stop_position,
    //             'questions' => $format === 'objective' ? $record->objectiveQuestions : $record->theoryQuestions,
    //             'format' => $record->format,
    //         ]
    //     ],200);
    // }


    // List all uploaded files by the authenticated user
    public function listUserFiles(Request $request)
    {
        $user = $request->user();

        // Get all files uploaded by the user, with their associated FileChunkQuestions
        //Find a more efficient way to do this, maybe using a single query with eager loading
        // or using a custom query to fetch all file types in one go.
        $pdfs = \App\Models\PDF::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();
        $ppts = \App\Models\PPT::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();
        $pptxs = \App\Models\PPTX::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();
        $docs = \App\Models\DOC::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();
        $docxs = \App\Models\DOCX::where('user_id', $user->id)
            ->with('fileChunkQuestions')
            ->get();


        return response()->json([
            'pdfs' => $pdfs,
            'ppts' => $ppts,
            'pptxs' => $pptxs,
            'docs' => $docs,
            'docxs' => $docxs,
        ]);
    }

    // Generate all chunks for a selected file, preventing duplicates
    public function generateChunks(Request $request)
    {
        $user = $request->user();

        $validator = Validator::make($request->all(), [
            'file_id' => 'required|integer',
            // Whitelist: this value is instantiated, so it must never be an arbitrary class name.
            'file_type' => ['required', 'string', \Illuminate\Validation\Rule::in(self::CHUNKABLE_FILE_MODELS)],
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $fileId = $request->input('file_id');
        $fileType = $request->input('file_type');

        // Scope to the caller's own files; a foreign id looks identical to a missing one.
        $fileModel = $fileType::where('id', $fileId)->where('user_id', $user->id)->first();
        if (!$fileModel) {
            return response()->json(['message' => 'File not found'], 404);
        }

        // Use the service method for chunking
        $chunks = $this->chunkQuestionGenerator->generateAllChunksForFile($fileModel);
        if ($chunks == []) {
            return response()->json(['message' => 'No More Chunks'], 404);
        }

        return response()->json(['chunks' => $chunks]);
    }

    // Get a signed URL for a PDF file (for Read Buddy viewer)
    public function signedUrl(Request $request, $fileId)
    {
        $user = $request->user();

        // Determine file type from query param or try PDF first
        $fileType = $request->input('file_type', 'pdf');
        $modelClass = match ($fileType) {
            'pdf' => \App\Models\PDF::class,
            'pptx' => \App\Models\PPTX::class,
            'docx' => \App\Models\DOCX::class,
            'ppt' => \App\Models\PPT::class,
            'doc' => \App\Models\DOC::class,
            default => \App\Models\PDF::class,
        };

        $fileModel = $modelClass::where('id', $fileId)
            ->where('user_id', $user->id)
            ->first();

        if (!$fileModel) {
            return response()->json(['message' => 'File not found'], 404);
        }

        $filePath = $fileModel->stored_pdf_file_path ?? $fileModel->stored_text_file_path;

        if (!$filePath) {
            return response()->json(['message' => 'No file path available'], 404);
        }

        // Generate a signed/temporary URL for private S3/Vercel Blob storage
        $url = Storage::disk('s3')->temporaryUrl(
            $filePath,
            now()->addMinutes(60)
        );

        return response()->json([
            'url' => $url,
            'file_path' => $filePath,
        ]);
    }

    // Get module info for a file
    public function moduleForFile(Request $request, $fileId)
    {
        $user = $request->user();
        // The reader sends the class basename ('PPTX'); the map below is lowercase.
        $fileType = strtolower((string) $request->input('file_type', 'pdf'));

        // Map short file type to full class name
        $fileTypeMap = [
            'pdf' => \App\Models\PDF::class,
            'pptx' => \App\Models\PPTX::class,
            'docx' => \App\Models\DOCX::class,
            'ppt' => \App\Models\PPT::class,
            'doc' => \App\Models\DOC::class,
        ];
        $fileType = $fileTypeMap[$fileType] ?? $fileType;

        $modelClass = match ($fileType) {
            'App\Models\PDF' => \App\Models\PDF::class,
            'App\Models\PPTX' => \App\Models\PPTX::class,
            'App\Models\DOCX' => \App\Models\DOCX::class,
            'App\Models\PPT' => \App\Models\PPT::class,
            'App\Models\DOC' => \App\Models\DOC::class,
            default => \App\Models\PDF::class,
        };

        $fileModel = $modelClass::where('id', $fileId)
            ->where('user_id', $user->id)
            ->first();

        if (!$fileModel) {
            return response()->json(['message' => 'File not found'], 404);
        }

        // Rows hold the short name ('pdf'); older rows may hold the class name.
        $shortType = strtolower(class_basename($fileType));
        $moduleFile = ModuleFile::whereIn('file_type', [$shortType, $fileType])
            ->where('file_id', $fileId)
            ->whereHas('module', fn ($q) => $q->where('user_id', $user->id))
            ->with('module')
            ->first();

        if (!$moduleFile) {
            return response()->json(['message' => 'File is not in a module'], 404);
        }

        return response()->json([
            'module' => $moduleFile->module,
            'module_id' => $moduleFile->module_id,
            'module_name' => $moduleFile->module->name,
        ]);
    }
}
