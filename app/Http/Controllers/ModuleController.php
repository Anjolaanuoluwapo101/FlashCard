<?php

namespace App\Http\Controllers;

use App\Http\Requests\ModuleRequest;
use App\Models\Module;
use App\Models\DOCX;
use App\Models\ModuleFile;
use App\Models\PDF;
use App\Models\PPTX;
use App\Services\MasteryProgressService;
use Illuminate\Http\Request;

class ModuleController extends Controller
{
    // Maps the short file_type stored on ModuleFile to the table that holds the file.
    private const FILE_MODELS = [
        'pdf' => PDF::class,
        'pptx' => PPTX::class,
        'docx' => DOCX::class,
    ];

    public function index(Request $request)
    {
        $modules = Module::where('user_id', $request->user()->id)
            ->withCount('moduleFiles')
            ->latest()
            ->get();

        return response()->json(['modules' => $modules]);
    }

    public function store(ModuleRequest $request)
    {
        $module = Module::create([
            'user_id' => $request->user()->id,
            'name' => $request->name,
            'description' => $request->description,
        ]);

        return response()->json([
            'message' => 'Module created successfully',
            'module' => $module,
        ], 201);
    }

    public function show(Request $request, Module $module)
    {
        if ($module->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $module->load('moduleFiles');

        return response()->json(['module' => $module]);
    }

    public function update(ModuleRequest $request, Module $module)
    {
        if ($module->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $module->update([
            'name' => $request->name,
            'description' => $request->description,
        ]);
        app(MasteryProgressService::class)->forgetUser($request->user()->id);

        return response()->json([
            'message' => 'Module updated successfully',
            'module' => $module,
        ]);
    }

    public function destroy(Request $request, Module $module)
    {
        if ($module->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $module->delete();
        app(MasteryProgressService::class)->forgetUser($request->user()->id);

        return response()->json(['message' => 'Module deleted successfully']);
    }

    public function addFile(Request $request, Module $module)
    {
        if ($module->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $request->validate([
            'file_id' => 'required|integer',
            'file_type' => 'required|string|in:pdf,pptx,docx',
        ]);

        $modelClass = self::FILE_MODELS[$request->file_type];
        $ownsFile = $modelClass::where('id', $request->file_id)
            ->where('user_id', $request->user()->id)
            ->exists();
        if (!$ownsFile) {
            return response()->json(['message' => 'File not found'], 404);
        }

        ModuleFile::updateOrCreate(
            [
                'module_id' => $module->id,
                'file_type' => $request->file_type,
                'file_id' => $request->file_id,
            ],
            [
                'module_id' => $module->id,
            ]
        );
        app(MasteryProgressService::class)->forgetUser($request->user()->id);

        return response()->json(['message' => 'File added to module']);
    }

    public function removeFile(Request $request, Module $module, ModuleFile $moduleFile)
    {
        if ($module->user_id !== $request->user()->id || $moduleFile->module_id !== $module->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $moduleFile->delete();
        app(MasteryProgressService::class)->forgetUser($request->user()->id);

        return response()->json(['message' => 'File removed from module']);
    }
}
