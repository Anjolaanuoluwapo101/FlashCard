import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { Viewer, Worker } from '@react-pdf-viewer/core';
import { defaultLayoutPlugin } from '@react-pdf-viewer/default-layout';
import { highlightPlugin, HighlightArea } from '@react-pdf-viewer/highlight';
import '@react-pdf-viewer/core/lib/styles/index.css';
import '@react-pdf-viewer/default-layout/lib/styles/index.css';
import '@react-pdf-viewer/highlight/lib/styles/index.css';
import '../../../css/PDFReader.css';
import { NotebookPen, CheckCircle2, XCircle, Pencil, Trash2, Highlighter, ChevronLeft, PenTool, Undo2, Redo2, RotateCcw } from 'lucide-react';
import { ReactSketchCanvas, ReactSketchCanvasRef } from 'react-sketch-canvas';
import FactoryAI from '../thirdpartyapis/FactoryAI';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import highlighterColors from './highlighter-colors.json';
import { usePage } from '@inertiajs/react';
import { csrfHeaders } from '@/lib/csrf';

// --- TYPES & INTERFACES ---

/**
 * Basic User interface for authentication context.
 */
interface User {
    id: number;
    name: string;
    email: string;
}

/**
 * Note type representing a user-created highlight and associated comment.
 * Aligned with the Laravel backend 'notes' table schema.
 */
export interface NoteType {
    id: number;         // Unique ID from database
    pageIndex: number;  // 0-indexed page number in PDF
    content: string;    // The actual highlighted text from the PDF
    rectangles: HighlightArea[]; // Bounding box coordinates for the highlight
    quote?: string;     // The user's personal comment/note about the highlight
    color?: string;     // The RGBA/Hex color code for the highlight
}

// --- SUB-COMPONENTS ---

/**
 * PDFNotesSidebar: Displays a vertical list of all notes created for the current PDF.
 * Supports inline editing and deletion of notes.
 */
function PDFNotesSidebar({ 
    notes, 
    onUpdateNote, 
    onDeleteNote 
}: { 
    notes: NoteType[],
    onUpdateNote: (noteId: number, newContent: string) => void,
    onDeleteNote: (noteId: number) => void
}) {
    // Local state to track which note is currently being edited
    const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
    const [editContent, setEditContent] = useState('');

    /** Opens the edit textarea for a specific note */
    const startEditing = useCallback((note: NoteType) => {
        setEditingNoteId(note.id);
        setEditContent(note.quote || ''); // We edit the 'quote' (user note), not the 'content' (highlighted text)
    }, []);

    /** Closes edit mode without saving */
    const cancelEditing = useCallback(() => {
        setEditingNoteId(null);
        setEditContent('');
    }, []);

    /** Triggers the update callback and resets local edit state */
    const saveEditing = useCallback((noteId: number) => {
        if (editContent.trim()) {
            onUpdateNote(noteId, editContent);
            cancelEditing();
        }
    }, [editContent, onUpdateNote, cancelEditing]);

    return (
        <aside className="w-full">
            <h4 className="text-sm font-black uppercase tracking-widest text-slate-500 mb-4 px-1">Library Notes</h4>
            <div className="space-y-4">
                {notes.length === 0 && (
                    <div className="text-center p-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                        <p className="text-sm text-slate-400 italic">No notes created for this document yet.</p>
                    </div>
                )}
                {notes.map(note => (
                    <div key={note.id} className="relative group p-4 bg-white border border-slate-100 rounded-xl shadow-sm hover:shadow-md transition-all">
                        {/* The PDF text content (Source) */}
                        <blockquote 
                            className="text-sm italic text-slate-500 border-l-4 pl-3 mb-3"
                            style={{ borderLeftColor: note.color || 'rgba(254, 240, 138, 0.4)' }}
                        >
                            {note.content || 'Highlighted Text'}
                        </blockquote>
                        
                        {editingNoteId === note.id ? (
                            <div className="mt-2 space-y-2">
                                <textarea
                                    value={editContent}
                                    onChange={(e) => setEditContent(e.target.value)}
                                    className="w-full text-sm p-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:outline-none resize-none text-slate-700 font-medium"
                                    rows={3}
                                    autoFocus
                                />
                                <div className="flex gap-2">
                                    <Button size="sm" onClick={() => saveEditing(note.id)} className="flex-1 font-bold">Save Changes</Button>
                                    <Button size="sm" variant="outline" onClick={cancelEditing} className="flex-1 font-bold border-slate-200 text-slate-600">Cancel</Button>
                                </div>
                            </div>
                        ) : (
                            <div className="relative">
                                {/* The User's Note (Reflection) */}
                                <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                                    {note.quote || <span className="text-slate-300 italic">Empty reflection...</span>}
                                </div>
                                
                                {/* Quick Action Buttons (Visible on hover) */}
                                <div className="absolute -top-1 -right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-primary hover:bg-blue-50 rounded-full" onClick={() => startEditing(note)}>
                                        <Pencil className="h-4 w-4" />
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full" onClick={() => onDeleteNote(note.id)}>
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </aside>
    );
}

/**
 * Toast: Simple ephemeral notification component.
 */
const Toast = ({ message, type, onClose }: { message: string, type: 'success' | 'info', onClose: () => void }) => {
    useEffect(() => {
        const timer = setTimeout(onClose, 3000);
        return () => clearTimeout(timer);
    }, [onClose]);

    return (
        <div className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[9999] max-w-[calc(100vw-2rem)] px-5 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-10 fade-in duration-300 ${type === 'success' ? 'bg-lime-50 border border-lime-200 text-lime-700' : 'bg-slate-800 border border-slate-900 text-white'}`}>
            {type === 'success' ? <CheckCircle2 className="w-5 h-5 text-lime-600" /> : <XCircle className="w-5 h-5 text-slate-300" />}
            <span className="font-bold text-sm">{message}</span>
        </div>
    );
};

/**
 * HighlightTarget: Floating button that appears when text is selected in the PDF.
 */
const HighlightTarget = ({ props, onTextSelect }: { props: any, onTextSelect?: (text: string) => void }) => {
    useEffect(() => {
        if (props.selectedText && onTextSelect) {
            onTextSelect(props.selectedText);
        }
    }, [props.selectedText, onTextSelect]);

    return (
        <Button
            size="sm"
            onClick={(e) => {
                e.stopPropagation(); 
                props.toggle();
            }}
            className="absolute z-[1000] bg-primary hover:bg-primary/90 text-white font-bold shadow-xl rounded-full px-4 -translate-y-full mt-[-8px] animate-in fade-in zoom-in duration-200"
            style={{
                left: `${props.selectionRegion.left}%`,
                top: `${props.selectionRegion.top}%`,
            }}
        >
            <NotebookPen className="w-3.5 h-3.5 mr-1.5" />
            Annotate
        </Button>
    );
};

/**
 * PageDrawingLayer: A transparent SVG canvas overlay for freehand drawing on a single PDF page.
 * Uses a "Signal System" (triggers) to handle actions like Undo/Redo from the parent.
 */
function PageDrawingLayer({ 
    pageIndex, 
    width, 
    height, 
    isPenMode, 
    activeColor, 
    strokeWidth, 
    initialPaths,
    undoTrigger,
    redoTrigger,
    clearTrigger,
    lastActivePage,
    onUpdate 
}: { 
    pageIndex: number, 
    width: number, 
    height: number, 
    isPenMode: boolean, 
    activeColor: string, 
    strokeWidth: number,
    initialPaths: any[],
    undoTrigger: number,
    redoTrigger: number,
    clearTrigger: number,
    lastActivePage: number | null,
    onUpdate: (pageIndex: number, paths: any[]) => void
}) {
    const canvasRef = useRef<ReactSketchCanvasRef>(null);

    // Load initial paths only ONCE on mount to prevent lag
    useEffect(() => {
        if (initialPaths && initialPaths.length > 0) {
            canvasRef.current?.loadPaths(initialPaths);
        }
    }, []);

    // WATCHERS FOR SIGNALS FROM PARENT
    // These effects respond to incrementing triggers to perform native canvas actions

    useEffect(() => {
        if (undoTrigger > 0 && pageIndex === lastActivePage) {
            canvasRef.current?.undo();
        }
    }, [undoTrigger, pageIndex, lastActivePage]);

    useEffect(() => {
        if (redoTrigger > 0 && pageIndex === lastActivePage) {
            canvasRef.current?.redo();
        }
    }, [redoTrigger, pageIndex, lastActivePage]);

    useEffect(() => {
        if (clearTrigger > 0 && pageIndex === lastActivePage) {
            canvasRef.current?.clearCanvas();
        }
    }, [clearTrigger, pageIndex, lastActivePage]);

    return (
        <div 
            className="absolute inset-0 z-10 overflow-hidden"
            style={{ width, height, pointerEvents: isPenMode ? 'auto' : 'none' }}
        >
            <ReactSketchCanvas
                ref={canvasRef}
                strokeWidth={strokeWidth}
                strokeColor={activeColor.replace('0.4', '1')} // Make pen strokes opaque
                canvasColor="transparent"
                onStroke={() => {
                    // Export paths after every stroke for persistent storage in parent state
                    canvasRef.current?.exportPaths().then(paths => {
                        onUpdate(pageIndex, paths);
                    });
                }}
                className="w-full h-full border-0"
                style={{ border: 'none' }}
            />
        </div>
    );
}

/**
 * PDFViewer: The internal wrapper for the @react-pdf-viewer core.
 * Injects custom plugins for highlighting and per-page freehand drawing.
 */
function PDFViewer({
    fileUrl,
    notes,
    onAddNote,
    onTextSelect,
    onUpdateNote,
    onDeleteNote,
    activeColor,
    isPenMode,
    strokeWidth,
    pageDrawings,
    onUpdateDrawing,
    undoTrigger,
    redoTrigger,
    clearTrigger,
    lastActivePage
}: {
    fileUrl: string,
    notes: NoteType[],
    onAddNote: (noteData: { content: string, pageIndex: number, rectangles: HighlightArea[], quote?: string, color?: string }) => void,
    onTextSelect?: (text: string) => void,
    onToast?: (message: string, type: 'success' | 'info') => void,
    onUpdateNote: (noteId: number, newContent: string) => void,
    onDeleteNote: (noteId: number) => void,
    activeColor: string,
    isPenMode: boolean,
    strokeWidth: number,
    pageDrawings: Record<number, any[]>,
    onUpdateDrawing: (pageIndex: number, paths: any[]) => void,
    undoTrigger: number,
    redoTrigger: number,
    clearTrigger: number,
    lastActivePage: number | null
}) {
    const [message, setMessage] = useState(""); 

    // PLUGIN: Per-Page Drawing Layer
    // useMemo prevents the plugin from being re-created on every render, avoiding UI flicker
    const drawingPluginInstance = useMemo(() => ({
        renderPageLayer: (props: any) => (
            <PageDrawingLayer
                pageIndex={props.pageIndex}
                width={props.width}
                height={props.height}
                isPenMode={isPenMode}
                activeColor={activeColor}
                strokeWidth={strokeWidth}
                initialPaths={pageDrawings[props.pageIndex] || []}
                onUpdate={onUpdateDrawing}
                undoTrigger={undoTrigger}
                redoTrigger={redoTrigger}
                clearTrigger={clearTrigger}
                lastActivePage={lastActivePage}
            />
        ),
    }), [isPenMode, activeColor, strokeWidth, pageDrawings, onUpdateDrawing, undoTrigger, redoTrigger, clearTrigger, lastActivePage]);

    // PLUGIN: Text Highlighting & Annotation Popups
    const highlightPluginInstance = highlightPlugin({
        renderHighlightTarget: (props) => (
            <HighlightTarget props={props} onTextSelect={onTextSelect} />
        ),
        renderHighlightContent: (props: any) => {
            // Check if this specific area already has a note (for editing/deletion from popup)
            const existingNote = notes.find(note =>
                note.pageIndex === props.pageIndex &&
                JSON.stringify(note.rectangles) === JSON.stringify(props.highlightAreas)
            );
            const noteId = existingNote?.id;

            return (
                <div
                    className="absolute z-[1000] bg-white border border-slate-200 p-4 rounded-xl shadow-2xl flex flex-col gap-3 min-w-[260px] max-w-[min(320px,calc(100vw-2rem))] animate-in fade-in zoom-in duration-200"
                    style={{
                        left: `${props.selectionRegion.left}%`,
                        top: `${props.selectionRegion.top + props.selectionRegion.height}%`,
                        transform: 'translateY(8px)',
                    }}
                >
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Your Annotation</label>
                        <textarea
                            rows={3}
                            value={message}
                            onChange={e => setMessage(e.target.value)}
                            placeholder="Write your thoughts about this selection..."
                            className="w-full text-sm p-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:outline-none resize-none text-slate-700"
                        />
                    </div>
                    <div className="flex gap-2">
                        {noteId && (
                            <Button
                                size="sm"
                                variant="destructive"
                                className="flex-1 font-bold shadow-sm"
                                onClick={() => {
                                    onDeleteNote(noteId);
                                    setMessage('');
                                    props.cancel();
                                }}
                            >
                                Delete
                            </Button>
                        )}
                        <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 font-bold border-slate-200 text-slate-600"
                            onClick={() => {
                                setMessage('');
                                props.cancel();
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            size="sm"
                            className="flex-1 font-bold shadow-sm"
                            onClick={() => {
                                if (message.trim()) {
                                    if (noteId) {
                                        onUpdateNote(noteId, message);
                                    } else {
                                        // MAPPING: content = highlighted text, quote = user note
                                        onAddNote({ 
                                            content: props.selectedText, 
                                            pageIndex: props.highlightAreas[0].pageIndex, 
                                            rectangles: props.highlightAreas, 
                                            quote: message, 
                                            color: activeColor 
                                        });
                                    }
                                    setMessage('');
                                    props.cancel();
                                }
                            }}
                        >
                            {noteId ? 'Update' : 'Save Note'}
                        </Button>
                    </div>
                </div>
            );
        },
        renderHighlights: (props: any) => (
            <>
                {notes.map(note => {
                    let rects: HighlightArea[] = [];
                    try {
                        const parsed = typeof note.rectangles === 'string' ? JSON.parse(note.rectangles) : note.rectangles;
                        rects = Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []);
                    } catch {
                        // ignore parse errors
                    }

                    return rects.map((area: HighlightArea, idx: number) => {
                        if (area.pageIndex !== props.pageIndex) return null;
                        return (
                            <div
                                key={`${note.id}-${idx}`}
                                style={{ ...props.getCssProperties(area, props.rotation), background: note.color || 'rgba(254, 240, 138, 0.4)', opacity: 0.4 }}
                            />
                        );
                    });
                })}
            </>
        ),
    });

    const defaultLayoutPluginInstance = defaultLayoutPlugin();

    return (
        <Worker workerUrl="https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js">
            <style>
                {`
                    .rpv-core__viewer ::selection {
                        background: ${activeColor} !important;
                    }
                `}
            </style>
            <Viewer
                fileUrl={fileUrl}
                plugins={[defaultLayoutPluginInstance, highlightPluginInstance, drawingPluginInstance]}
            />
        </Worker>
    );
}

// --- MAIN COMPONENT ---

interface PDFReaderProps {
    src: string | Blob;
    pdfKey: string;
}

/**
 * PDFReader: Comprehensive PDF reading, annotation, and drawing tool.
 * Features: 100-color palette, per-page freehand drawing, AI assistant, and dual-history Undo/Redo.
 */
export default function PDFReader({ src, pdfKey }: PDFReaderProps) {
    // --- STATE MANAGEMENT ---
    const [fileUrl, setFileUrl] = useState<string>(typeof src === 'string' ? src : '');
    const [notes, setNotes] = useState<NoteType[]>([]); 
    const [selectedText, setSelectedText] = useState<string | null>(null);
    const [showAIResults, setShowAIResults] = useState(false);
    const [toast, setToast] = useState<{ message: string, type: 'success' | 'info' } | null>(null);
    
    // Independent Colors for Tools
    const [activeHighlighterColor, setActiveHighlighterColor] = useState('rgba(254, 240, 138, 0.4)'); 
    const [activePenColor, setActivePenColor] = useState('rgba(59, 130, 246, 1.0)'); // Default blue pen
    
    const [isHighlighterExpanded, setIsHighlighterExpanded] = useState(false);
    const [isPenMode, setIsPenMode] = useState(false);
    const [strokeWidth, setStrokeWidth] = useState(4);
    
    // Per-page Drawing Data
    const [pageDrawings, setPageDrawings] = useState<Record<number, any[]>>({});
    const [lastDrawnPageIndex, setLastDrawnPageIndex] = useState<number | null>(null);
    
    // Signal Triggers for Drawing Actions (Signal System)
    const [undoTrigger, setUndoTrigger] = useState(0);
    const [redoTrigger, setRedoTrigger] = useState(0);
    const [clearTrigger, setClearTrigger] = useState(0);
    
    // Highlighter History Stack
    const [noteHistory, setNoteHistory] = useState<NoteType[]>([]);
    const [noteRedoStack, setNoteRedoStack] = useState<NoteType[]>([]);

    const { auth } = usePage().props as unknown as { auth: { user: User | null } };

    // Derived State: Active color based on current tool mode
    const activeColor = useMemo(() => isPenMode ? activePenColor : activeHighlighterColor, [isPenMode, activePenColor, activeHighlighterColor]);

    /** Initializes the PDF file URL from props */
    useEffect(() => {
        if (typeof src === 'string') setFileUrl(src);
        else {
            const url = URL.createObjectURL(src);
            setFileUrl(url);
            return () => URL.revokeObjectURL(url);
        }
    }, [src]);

    // --- API & BACKEND SYNC ---

    /**
     * storeNote: Persists a new note to the database.
     */
    const storeNote = useCallback(async (newNoteData: Omit<NoteType, 'id'>) => {
        try {
            const response = await fetch(`/read-buddy/notes`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    ...csrfHeaders(), 
                },
                body: JSON.stringify({
                    file_key: pdfKey,
                    page_index: newNoteData.pageIndex,
                    content: newNoteData.content,
                    rectangles: newNoteData.rectangles,
                    quote: newNoteData.quote,
                    color: newNoteData.color,
                }),            
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to sync note.');
            }

            const data = await response.json();
            setToast({ message: 'Annotation saved!', type: 'success' });
            return {
                ...data.note,
                rectangles: typeof data.note.rectangles === 'string' ? JSON.parse(data.note.rectangles) : data.note.rectangles
            };
        } catch (error: any) {
            console.error('Persistence Error:', error);
            setToast({ message: error.message || 'Connectivity issue. Note not saved.', type: 'info' });
            return null;
        }
    }, [pdfKey]);

    /**
     * updateNote: Updates an existing note's reflection/comment.
     */
    const updateNote = useCallback(async (noteId: number, updatedNoteData: Omit<NoteType, 'id'>) => {
        try {
            const response = await fetch(`/read-buddy/notes/${noteId}`, {
                method: 'PUT',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    ...csrfHeaders(), 
                },
                body: JSON.stringify({
                    page_index: updatedNoteData.pageIndex,
                    content: updatedNoteData.content,
                    rectangles: updatedNoteData.rectangles,
                    quote: updatedNoteData.quote,
                    color: updatedNoteData.color,
                }),
            });

            if (!response.ok) throw new Error('Update failed.');

            const data = await response.json();
            setToast({ message: 'Note updated.', type: 'success' });
            return {
                ...data.note,
                rectangles: typeof data.note.rectangles === 'string' ? JSON.parse(data.note.rectangles) : data.note.rectangles
            };
        } catch {
            setToast({ message: 'Failed to update note.', type: 'info' });
            return null;
        }
    }, []);

    /**
     * deleteNote: Removes a note from the database.
     */
    const deleteNote = useCallback(async (noteId: number) => {
        try {
            const response = await fetch(`/read-buddy/notes/${noteId}`, {
                method: 'DELETE',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    ...csrfHeaders(), 
                },
            });

            if (!response.ok) throw new Error('Deletion failed.');

            setToast({ message: 'Note removed.', type: 'success' });
            return true;
        } catch {
            setToast({ message: 'Error deleting note.', type: 'info' });
            return false;
        }
    }, []);

    // --- TOOL HANDLERS ---

    const saveDrawing = useCallback(async (pageIndex: number, paths: any[]) => {
        try {
            await fetch(`/read-buddy/drawings`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    ...csrfHeaders(), 
                },
                body: JSON.stringify({
                    file_key: pdfKey,
                    page_index: pageIndex,
                    paths: paths,
                }),            
            });
        } catch (error) {
            console.error('Failed to save drawing:', error);
        }
    }, [pdfKey]);

    /** Adds a new note and updates the local history for Undo support */
    const handleAddNote = useCallback(async (noteData: Omit<NoteType, 'id'>) => {
        // Optimistic UI update
        const tempId = Date.now();
        const optimisticNote = { ...noteData, id: tempId };
        setNotes((prev) => [...prev, optimisticNote]);

        const createdNote = await storeNote(noteData);
        if (createdNote) {
            setNotes((prev) => prev.map(n => n.id === tempId ? createdNote : n));
            setNoteHistory((prev) => [...prev, createdNote]);
            setNoteRedoStack([]); // New action clears Redo history
        } else {
            // Revert optimistic update on failure
            setNotes((prev) => prev.filter(n => n.id !== tempId));
        }
    }, [storeNote]);

    /** Handles note-specific Undo (reverts last created highlight) */
    const handleHighlighterUndo = useCallback(async () => {
        if (noteHistory.length === 0) return;
        
        const noteToUndo = noteHistory[noteHistory.length - 1];
        const success = await deleteNote(noteToUndo.id);
        
        if (success) {
            setNoteHistory(prev => prev.slice(0, -1));
            setNoteRedoStack(prev => [...prev, noteToUndo]);
            setNotes(prev => prev.filter(n => n.id !== noteToUndo.id));
        }
    }, [noteHistory, deleteNote]);

    /** Handles note-specific Redo (restores last undone highlight) */
    const handleHighlighterRedo = useCallback(async () => {
        if (noteRedoStack.length === 0) return;
        
        const noteToRedo = noteRedoStack[noteRedoStack.length - 1];
        const createdNote = await storeNote({
            pageIndex: noteToRedo.pageIndex,
            content: noteToRedo.content,
            rectangles: noteToRedo.rectangles,
            quote: noteToRedo.quote,
            color: noteToRedo.color
        });

        if (createdNote) {
            setNoteRedoStack(prev => prev.slice(0, -1));
            setNoteHistory(prev => [...prev, createdNote]);
            setNotes(prev => [...prev, createdNote]);
        }
    }, [noteRedoStack, storeNote]);

    /** Edits a note's comment */
    const handleEditNote = useCallback(async (noteId: number, newQuote: string) => {
        const noteToUpdate = notes.find(h => h.id === noteId);
        if (noteToUpdate) {
            const result = await updateNote(noteId, { ...noteToUpdate, quote: newQuote });
            if (result) {
                setNotes((prev) => prev.map((h) => (h.id === noteId ? { ...h, quote: newQuote } : h)));
            }
        }
    }, [notes, updateNote]);

    /** Deletes a note from the UI after confirming backend deletion */
    const handleDeleteNote = useCallback(async (noteId: number) => {
        const success = await deleteNote(noteId);
        if (success) {
            setNotes((prev) => prev.filter((h) => h.id !== noteId));
            setNoteHistory(prev => prev.filter(n => n.id !== noteId));
        }
    }, [deleteNote]);

    /** Initial load of all notes for the given PDF */
    useEffect(() => {
        const fetchData = async () => {
            if (pdfKey && auth.user) {
                try {
                    const [notesRes, drawingsRes] = await Promise.all([
                        fetch(`/read-buddy/notes/${pdfKey}`, {
                            method: 'GET',
                            credentials: 'include', 
                            headers: { 'Accept': 'application/json' },
                        }),
                        fetch(`/read-buddy/drawings/${pdfKey}`, {
                            method: 'GET',
                            credentials: 'include', 
                            headers: { 'Accept': 'application/json' },
                        })
                    ]);

                    if (notesRes.ok) {
                        const data = await notesRes.json();
                        const fetchedNotes: NoteType[] = data.notes.map((note: any) => ({
                            id: note.id,
                            pageIndex: note.pageIndex,
                            content: note.content,
                            rectangles: typeof note.rectangles === 'string' ? JSON.parse(note.rectangles) : note.rectangles,
                            quote: note.quote,
                            color: note.color,
                        }));
                        setNotes(fetchedNotes);
                    }

                    if (drawingsRes.ok) {
                        const data = await drawingsRes.json();
                        setPageDrawings(data.drawings || {});
                    }

                } catch (error: any) {
                    console.error('Init Error:', error);
                }
            }
        };
        fetchData();
    }, [pdfKey, auth.user]);

    // --- RENDER ---

    return (
        <div className="relative flex w-full h-full bg-slate-50 overflow-hidden font-sans">
            <main className="flex-1 flex flex-col min-w-0 p-2 sm:p-4 box-border relative">
                
                {/* --- COMPONENT: EXPANDABLE SIDEBAR (COLOR PICKER) --- */}
                <div className={`absolute top-1/2 left-0 -translate-y-1/2 z-[100] transition-all duration-300 ease-in-out flex items-center ${isHighlighterExpanded ? 'translate-x-0' : '-translate-x-[calc(100%-32px)]'}`}>
                    <div className="flex flex-col bg-white/90 backdrop-blur-xl border border-slate-200 rounded-r-2xl shadow-2xl overflow-hidden min-w-[280px]">
                        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{isPenMode ? 'Pen Palette' : 'Highlight Palette'}</span>
                            </div>
                            <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-slate-600" onClick={() => setIsHighlighterExpanded(false)}>
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                        </div>

                        <div className="p-3 max-h-[50vh] overflow-y-auto custom-scrollbar">
                            <TooltipProvider>
                                <div className="grid grid-cols-5 gap-2">
                                    {highlighterColors.map((color) => (
                                        <Tooltip key={color.value} delayDuration={300}>
                                            <TooltipTrigger asChild>
                                                <button
                                                    onClick={() => isPenMode ? setActivePenColor(color.value) : setActiveHighlighterColor(color.value)}
                                                    className={`w-10 h-10 sm:w-8 sm:h-8 rounded-full border-2 transition-all hover:scale-110 active:scale-95 flex items-center justify-center ${
                                                        activeColor === color.value ? 'border-primary shadow-md ring-2 ring-primary/20' : 'border-transparent'
                                                    }`}
                                                    style={{ backgroundColor: color.value.replace('0.4', '1') }}
                                                >
                                                    {activeColor === color.value && <div className="w-1.5 h-1.5 bg-white rounded-full shadow-sm animate-in zoom-in duration-200" />}
                                                </button>
                                            </TooltipTrigger>
                                            <TooltipContent side="right">
                                                <p className="text-xs font-bold">{color.name}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    ))}
                                </div>
                            </TooltipProvider>
                        </div>
                    </div>
                    
                    {!isHighlighterExpanded && (
                        <button 
                            onClick={() => setIsHighlighterExpanded(true)}
                            className="w-8 h-24 bg-white/90 backdrop-blur-md border-y border-r border-slate-200 rounded-r-xl shadow-lg flex flex-col items-center justify-center gap-2 hover:bg-white transition-colors group"
                        >
                            {isPenMode ? <PenTool className="h-4 w-4 text-slate-400 group-hover:text-primary" /> : <Highlighter className="h-4 w-4 text-slate-400 group-hover:text-primary" />}
                            <div className="w-3 h-3 rounded-full shadow-inner border border-white/50" style={{ backgroundColor: activeColor.replace('0.4', '1') }} />
                        </button>
                    )}
                </div>

                {/* --- COMPONENT: PDF VIEWER AREA --- */}
                <div className="flex-1 min-h-0 border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm relative group/canvas">
                    <PDFViewer
                        fileUrl={fileUrl}
                        notes={notes}
                        onAddNote={handleAddNote}
                        onTextSelect={setSelectedText}
                        onToast={(m, t) => setToast({ message: m, type: t })}
                        onUpdateNote={handleEditNote}
                        onDeleteNote={handleDeleteNote}
                        activeColor={activeColor}
                        isPenMode={isPenMode}
                        strokeWidth={strokeWidth}
                        pageDrawings={pageDrawings}
                        onUpdateDrawing={(idx, paths) => {
                            setPageDrawings(p => ({ ...p, [idx]: paths }));
                            setLastDrawnPageIndex(idx);
                            saveDrawing(idx, paths);
                        }}
                        undoTrigger={undoTrigger}
                        redoTrigger={redoTrigger}
                        clearTrigger={clearTrigger}
                        lastActivePage={lastDrawnPageIndex}
                    />

                    {/* --- COMPONENT: FLOATING QUICK ACTION BAR --- */}
                    <div className="absolute bottom-20 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 flex max-w-[calc(100%-1rem)] items-center gap-1 sm:gap-2 overflow-x-auto p-2 sm:p-2.5 bg-white/95 backdrop-blur-xl border border-slate-200 rounded-full shadow-[0_20px_50px_-12px_rgba(0,0,0,0.15)] animate-in slide-in-from-bottom-5 duration-500">
                        {/* TOOL SWITCHER */}
                        <div className="flex bg-slate-100/80 p-1 rounded-full mr-1">
                            <button 
                                onClick={() => setIsPenMode(false)}
                                className={`w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center rounded-full transition-all ${!isPenMode ? 'bg-white shadow-sm text-primary scale-110' : 'text-slate-400 hover:text-slate-600'}`}
                                title="Highlighter Mode"
                            >
                                <Highlighter className="w-4 h-4" />
                            </button>
                            <button 
                                onClick={() => setIsPenMode(true)}
                                className={`w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center rounded-full transition-all ${isPenMode ? 'bg-white shadow-sm text-primary scale-110' : 'text-slate-400 hover:text-slate-600'}`}
                                title="Pen/Drawing Mode"
                            >
                                <PenTool className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="h-4 w-px bg-slate-200 mx-1" />

                        {/* UNDO / REDO / CLEAR */}
                        <button 
                            onClick={() => isPenMode ? setUndoTrigger(p => p + 1) : handleHighlighterUndo()}
                            className="w-10 h-10 sm:w-8 sm:h-8 shrink-0 flex items-center justify-center text-slate-500 hover:text-primary hover:bg-blue-50 rounded-full transition-all active:scale-90"
                            title={isPenMode ? "Undo Drawing Stroke" : "Undo Highlight"}
                        >
                            <Undo2 className="w-4 h-4" />
                        </button>
                        <button 
                            onClick={() => isPenMode ? setRedoTrigger(p => p + 1) : handleHighlighterRedo()}
                            className="w-10 h-10 sm:w-8 sm:h-8 shrink-0 flex items-center justify-center text-slate-500 hover:text-primary hover:bg-blue-50 rounded-full transition-all active:scale-90"
                            title={isPenMode ? "Redo Drawing Stroke" : "Redo Highlight"}
                        >
                            <Redo2 className="w-4 h-4" />
                        </button>
                        <button 
                            onClick={() => {
                                if (isPenMode) {
                                    if (confirm('Clear all drawings on this page?')) setClearTrigger(p => p + 1);
                                } else {
                                    setToast({ message: 'Highlight removal via sidebar.', type: 'info' });
                                }
                            }}
                            className="w-10 h-10 sm:w-8 sm:h-8 shrink-0 flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                            title="Clear Tool"
                        >
                            <RotateCcw className="w-4 h-4" />
                        </button>

                        <div className="h-4 w-px bg-slate-200 mx-1" />

                        {/* TOOL CUSTOMIZER */}
                        <div className="flex items-center gap-3 px-2">
                            {isPenMode && (
                                <div className="flex items-center gap-2 group animate-in fade-in slide-in-from-right-2 duration-300">
                                    <span className="hidden sm:inline text-[9px] font-black uppercase text-slate-400">Size</span>
                                    <input 
                                        type="range" 
                                        min="1" max="20" 
                                        value={strokeWidth} 
                                        onChange={(e) => setStrokeWidth(parseInt(e.target.value))}
                                        className="w-16 h-1 bg-slate-200 rounded-full appearance-none cursor-pointer accent-primary"
                                    />
                                </div>
                            )}
                            <button 
                                className="w-7 h-7 rounded-full border-2 border-white shadow-sm flex-shrink-0 cursor-pointer hover:scale-110 active:scale-95 transition-transform ring-1 ring-slate-200" 
                                style={{ backgroundColor: activeColor.replace('0.4', '1') }}
                                onClick={() => setIsHighlighterExpanded(true)}
                                title="Change Tool Color"
                            />
                        </div>
                    </div>
                </div>
            </main>

            {/* --- COMPONENT: LIBRARY SHEET (SIDEBAR) --- */}
            <Sheet>
                <SheetTrigger asChild>
                    <Button
                        size="lg"
                        aria-label="Reflections and AI" className="absolute bottom-4 right-4 sm:bottom-8 sm:right-8 h-14 rounded-full px-4 sm:px-6 shadow-2xl bg-primary hover:bg-primary/90 text-white font-bold animate-in zoom-in duration-500"
                    >
                        <NotebookPen className="w-5 h-5 sm:mr-2" />
                        <span className="hidden sm:inline">Reflections & AI</span>
                    </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-full max-w-full sm:w-[540px] sm:max-w-[540px] flex flex-col h-full bg-white p-0 border-l border-slate-200 shadow-2xl">
                    <SheetHeader className="p-6 border-b border-slate-100 bg-slate-50/30">
                        <SheetTitle className="text-xl font-black text-slate-800 tracking-tight">Reading Hub</SheetTitle>
                    </SheetHeader>
                    
                    <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
                        {/* Note List Section */}
                        <PDFNotesSidebar 
                            notes={notes} 
                            onUpdateNote={handleEditNote} 
                            onDeleteNote={handleDeleteNote}
                        />

                        {/* AI Assistant Section */}
                        <div className="mt-8 border-t border-slate-100 pt-8">
                            <div className="flex items-center gap-2 mb-4">
                                <h4 className="text-sm font-black uppercase tracking-widest text-slate-500">AI Tutor</h4>
                                <div className="px-2 py-0.5 bg-blue-50 text-primary text-[8px] font-black rounded-full uppercase">Beta</div>
                            </div>
                            
                            {selectedText ? (
                                <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 shadow-inner">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 block">Context Selection</label>
                                        <textarea
                                            value={selectedText}
                                            onChange={(e) => setSelectedText(e.target.value)}
                                            className="w-full min-h-[100px] text-sm p-0 border-0 bg-transparent focus:ring-0 text-slate-700 resize-none font-medium italic"
                                        />
                                    </div>
                                    <div className="flex gap-2">
                                        <Button
                                            className="flex-1 font-bold shadow-lg shadow-primary/20"
                                            onClick={() => selectedText.trim() && setShowAIResults(true)}
                                        >
                                            Analyze with Gemini
                                        </Button>
                                        <Button variant="outline" onClick={() => {setSelectedText(''); setShowAIResults(false);}} className="font-bold border-slate-200">
                                            Clear
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-slate-400 text-sm italic text-center p-12 bg-slate-50/50 rounded-xl border border-slate-100 border-dashed">
                                    Highlight any text in the document to ask questions, summarize, or translate using AI.
                                </p>
                            )}

                            {showAIResults && selectedText && (
                                <div className="mt-6 p-1 bg-slate-100 rounded-xl animate-in zoom-in duration-300">
                                    <FactoryAI aiModelName='Gemini' prompt={selectedText} />
                                </div>
                            )}
                        </div>
                    </div>
                </SheetContent>
            </Sheet>

            {/* --- GLOBAL TOAST --- */}
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
        </div>
    );
}
