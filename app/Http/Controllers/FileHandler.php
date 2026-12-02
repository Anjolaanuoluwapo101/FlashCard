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
use Illuminate\Support\Facades\Log;
use Illuminate\Http\UploadedFile;
use Illuminate\Database\UniqueConstraintViolationException;
use App\Jobs\ConvertFileToPdfJob;
use App\Services\TextFileChunkReader;
use App\Services\ChunkQuestionGeneratorService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use App\Services\FileConversionService;

class FileHandler extends Controller
{
    // Short names stored on ModuleFile::file_type; ppt/doc are not processed so cannot be attached.
    private const INTERNAL_PATH_COLUMNS = ['stored_text_file_path', 'stored_pdf_file_path'];

    private const MODULE_FILE_TYPES =['pdf', 'pptx', 'docx'];

    // Only the types FileUploadRequest lets through; ppt/doc are rejected at validation.
    private const MODEL_BY_EXTENSION = [
        'pdf' => PDF::class,
        'pptx' => PPTX::class,
        'docx' => DOCX::class,
    ];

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

    public function upload(FileUploadRequest $request): JsonResponse
    {
        $user = $request->user();

        set_time_limit(0);

        $files = $request->file('files', []);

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
            $results[$index] = $this->processUpload($file, $user->id);
        }

        if ($module) {
            $this->attachResultsToModule($module, $results);
        }

        return response()->json(['results' => $results]);
    }

    /**
     * Process one uploaded file and describe the outcome. Anything stored before a failure is removed,
     * so a failed upload leaves no orphaned originals or text files behind.
     */
    private function processUpload(UploadedFile $file, int $userId): array
    {
        $name = $file->getClientOriginalName();
        // The type comes from the file's content, the same signal the `mimes` rule validated,
        // not from the extension the client chose to send.
        $extension = (string) $file->guessExtension();
        $result = ['file_type' => $extension, 'file' => $name];

        $modelClass = self::MODEL_BY_EXTENSION[$extension] ?? null;
        if (!$modelClass) {
            return $result + ['message' => 'Unsupported file type.'];
        }

        $contentHash = md5_file($file->getRealPath());
        $hash = md5($file->getSize() . $file->getMimeType() . $contentHash);

        $existing = $modelClass::where('hash', $hash)->where('user_id', $userId)->first();
        if ($existing) {
            // A repeat upload must not touch the stored read position, so no chunk is read here.
            return $result + ['message' => 'File already processed.', 'existing' => $existing];
        }

        $storedPaths = [];
        try {
            $originalPath = 'originals/' . Str::uuid()->toString() . '.' . $extension;
            Storage::putFileAs('originals', $file, basename($originalPath));
            $storedPaths[] = $originalPath;

            // PDFReader reads from the storage disk (S3/R2); the Office readers read the local temp file.
            $text = $extension === 'pdf'
                ? $this->pdfReader->extractText($originalPath)
                : $this->officeText($extension, $file->getPathname());

            $uniqueName = Str::uuid()->toString() . '.txt';
            $textFilePath = 'processed_texts/' . $uniqueName;
            Storage::put($textFilePath, $text);
            $storedPaths[] = $textFilePath;

            $record = $modelClass::create([
                'user_id' => $userId,
                'unique_name' => $uniqueName,
                'original_name' => $name,
                'mime_type' => $file->getMimeType(),
                'size' => $file->getSize(),
                'hash' => $hash,
                'stored_text_file_path' => $textFilePath,
                // Office files get their PDF later; the original is kept until then and deleted by the job.
                'stored_pdf_file_path' => $extension === 'pdf' ? $originalPath : null,
                'position' => 0,
            ]);
        } catch (UniqueConstraintViolationException) {
            // A concurrent upload of the same file won the race; use its record.
            $this->deleteStored($storedPaths);

            return $result + [
                'message' => 'File already processed.',
                'existing' => $modelClass::where('hash', $hash)->where('user_id', $userId)->first(),
            ];
        } catch (\Throwable $e) {
            $this->deleteStored($storedPaths);
            Log::error('Upload processing failed', ['file' => $name, 'error' => $e->getMessage()]);

            return $result + ['message' => 'Could not process this file. Check that it is not corrupted or password protected.'];
        }

        if ($extension === 'pdf') {
            return $result + ['message' => 'File processed successfully.', 'existing' => $record];
        }

        // Conversion can take minutes, so it runs after this response instead of holding the upload open.
        ConvertFileToPdfJob::dispatch($modelClass, $record->id, $originalPath)->afterResponse();

        return $result + [
            'message' => 'File processed successfully. The reading view is still being prepared.',
            'existing' => $record,
            'pdf_pending' => true,
        ];
    }

    private function officeText(string $extension, string $path): string
    {
        return $extension === 'pptx'
            ? $this->pptxReader->extractText($path)
            : $this->docxReader->extractText($path);
    }

    /** @param list<string> $paths */
    private function deleteStored(array $paths): void
    {
        foreach ($paths as $path) {
            try {
                Storage::delete($path);
            } catch (\Throwable $e) {
                Log::warning('Could not remove a stored file after a failed upload', ['path' => $path, 'error' => $e->getMessage()]);
            }
        }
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
            app(\App\Services\MasteryProgressService::class)->forgetUser($module->user_id);
        }
    }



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


        // Storage paths are internal; the client opens files through signed-url instead.
        $hide = fn ($files) => $files->each->makeHidden(self::INTERNAL_PATH_COLUMNS);

        return response()->json([
            'pdfs' => $hide($pdfs),
            'ppts' => $hide($ppts),
            'pptxs' => $hide($pptxs),
            'docs' => $hide($docs),
            'docxs' => $hide($docxs),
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
        if ($chunks === []) {
            // Empty means the text file was unreadable or held nothing to split, not "no more".
            return response()->json(['message' => 'This file has no readable text to split into sections.'], 422);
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

        // Only a real PDF can be shown in the viewer; the extracted .txt is not a reading view.
        $filePath = $fileModel->stored_pdf_file_path;

        if (!$filePath) {
            return response()->json(['message' => 'A reading view is not available for this file.'], 404);
        }

        $disk = Storage::disk();
        // Local disks cannot sign URLs, so they are served through an authenticated stream route.
        $url = $disk->providesTemporaryUrls()
            ? $disk->temporaryUrl($filePath, now()->addMinutes(60))
            : route('file.pdf', ['fileId' => $fileId, 'file_type' => $fileType]);

        return response()->json([
            'url' => $url,
            'file_path' => $filePath,
        ]);
    }

    // Stream a stored PDF through the app for disks that cannot hand out temporary URLs.
    public function streamPdf(Request $request, $fileId)
    {
        $modelClass = self::MODEL_BY_EXTENSION[$request->input('file_type', 'pdf')] ?? PDF::class;

        $path = $modelClass::where('id', $fileId)
            ->where('user_id', $request->user()->id)
            ->value('stored_pdf_file_path');

        if (!$path) {
            return response()->json(['message' => 'File not found'], 404);
        }

        // Files stored before the default disk changed may still be on the local disk.
        $disk = Storage::disk();
        if (!$disk->exists($path) && Storage::disk('local')->exists($path)) {
            $disk = Storage::disk('local');
        }

        return $disk->response($path, null, ['Content-Type' => 'application/pdf']);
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
