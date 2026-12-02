<?php

namespace App\Http\Controllers;

use App\Models\Note; // ADD THIS LINE
use App\Models\Drawing;
use Illuminate\Http\Request;
use App\Services\CacheService; // CacheService might still be used for other things
use Illuminate\Support\Facades\Auth;

class ReadBuddyController extends Controller
{
    private const MAX_PAGE_INDEX = 100000;
    private const MAX_NOTE_CHARS = 10000;
    private const MAX_RECTANGLES = 500;
    private const MAX_DRAWING_PATHS = 5000;
    private const MAX_COLOR_CHARS = 32;

    protected $cache;

    public function __construct(CacheService $cache)
    {
        $this->cache = $cache;
    }

    /**
     * Store a newly created note in storage.
     */
    public function storeNote(Request $request)
    {
        $request->validate([
            'file_key' => 'required|string',
            'page_index' => 'required|integer|min:0|max:' . self::MAX_PAGE_INDEX,
            'content' => 'required|string|max:' . self::MAX_NOTE_CHARS,
            'rectangles' => 'nullable|array|max:' . self::MAX_RECTANGLES,
            'quote' => 'nullable|string|max:' . self::MAX_NOTE_CHARS,
            'color' => 'nullable|string|max:' . self::MAX_COLOR_CHARS,
        ]);

        $note = Note::create([
            'user_id' => $request->user()->id,
            'file_key' => $request->file_key,
            'page_index' => $request->page_index,
            'content' => $request->content,
            'rectangles' => $request->rectangles,
            'quote' => $request->quote,
            'color' => $request->color,
        ]);

        return response()->json([
            'status' => 'ok',
            'note' => [
                'id' => $note->id,
                'pageIndex' => $note->page_index,
                'content' => $note->content,
                'rectangles' => $note->rectangles,
                'quote' => $note->quote,
                'color' => $note->color,
            ], // Return the created note with its ID
        ], 201);
    }

    /**
     * Update the specified note in storage.
     */
    public function updateNote(Request $request, Note $note)
    {
        // Ensure the authenticated user owns the note
        if ($request->user()->id !== $note->user_id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $request->validate([
            'page_index' => 'required|integer|min:0|max:' . self::MAX_PAGE_INDEX,
            'content' => 'required|string|max:' . self::MAX_NOTE_CHARS,
            'rectangles' => 'nullable|array|max:' . self::MAX_RECTANGLES,
            'quote' => 'nullable|string|max:' . self::MAX_NOTE_CHARS,
            'color' => 'nullable|string|max:' . self::MAX_COLOR_CHARS,
        ]);

        $note->update([
            'page_index' => $request->page_index,
            'content' => $request->content,
            'rectangles' => $request->rectangles,
            'quote' => $request->quote,
            'color' => $request->color,
        ]);

        return response()->json([
            'status' => 'ok', 
            'note' => [
                'id' => $note->id,
                'pageIndex' => $note->page_index,
                'content' => $note->content,
                'rectangles' => $note->rectangles,
                'quote' => $note->quote,
                'color' => $note->color,
            ]
        ]);
    }

    /**
     * Remove the specified note from storage.
     */
    public function destroyNote(Request $request, Note $note)
    {
        // Ensure the authenticated user owns the note
        if ($request->user()->id !== $note->user_id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $note->delete();

        return response()->json(['status' => 'ok', 'message' => 'Note deleted successfully']);
    }

    // Load notes for a PDF, scoped to the user (keep this)
    public function loadNotes(Request $request, $pdf_key)
    {
        $userId = $request->user()->id;

        $notes = Note::where('user_id', $userId)
            ->where('file_key', $pdf_key)
            ->get(['id', 'page_index', 'content', 'rectangles', 'quote', 'color']) // Include quote and color
            ->map(function ($note) {
                // Reformat to match the frontend's expected structure
                return [
                    'id' => $note->id,
                    'pageIndex' => $note->page_index,
                    'content' => $note->content,
                    'rectangles' => $note->rectangles, // Will be cast from JSON to array
                    'quote' => $note->quote,
                    'color' => $note->color,
                ];
            });

        return response()->json(['notes' => $notes->toArray()]);
    }

    public function storeDrawing(Request $request)
    {
        $request->validate([
            'file_key' => 'required|string',
            'page_index' => 'required|integer|min:0|max:' . self::MAX_PAGE_INDEX,
            'paths' => 'present|nullable|array|max:' . self::MAX_DRAWING_PATHS,
        ]);

        $drawing = Drawing::updateOrCreate(
            [
                'user_id' => $request->user()->id,
                'file_key' => $request->file_key,
                'page_index' => $request->page_index,
            ],
            [
                'paths' => $request->paths,
            ]
        );

        return response()->json(['status' => 'ok', 'drawing' => $drawing]);
    }

    public function loadDrawings(Request $request, $pdf_key)
    {
        $drawings = Drawing::where('user_id', $request->user()->id)
            ->where('file_key', $pdf_key)
            ->get();

        $pageDrawings = [];
        foreach ($drawings as $drawing) {
            $pageDrawings[$drawing->page_index] = $drawing->paths ?? [];
        }

        return response()->json(['drawings' => $pageDrawings]);
    }
}
