import { useEffect, useState, useRef } from 'react';
import { Viewer, Worker } from '@react-pdf-viewer/core';
import { defaultLayoutPlugin } from '@react-pdf-viewer/default-layout';
import { highlightPlugin, HighlightArea, SelectionData, Trigger } from '@react-pdf-viewer/highlight';
import '@react-pdf-viewer/core/lib/styles/index.css';
import '@react-pdf-viewer/default-layout/lib/styles/index.css';
import '@react-pdf-viewer/highlight/lib/styles/index.css';
import '../../../css/PDFReader.css';

// Note type for storing highlights and user notes
export type Note = {
    id: number; // Unique note ID
    content: string; // User's note
    highlightAreas: HighlightArea[]; // Highlighted regions in the PDF
    quote: string; // The highlighted text
};

// Sidebar component to display all notes
function PDFNotesSidebar({ notes }: { notes: Note[] }) {
    return (
        <aside className="pdfreader2-sidebar">
            <h4 className="pdfreader2-sidebar-title">Notes</h4>
            <div className="pdfreader2-notes-list">
                {notes.length === 0 && <div className="pdfreader2-note-empty">No notes yet.</div>}
                {notes.map(note => (
                    <div key={note.id} className="pdfreader2-note">
                        <blockquote>{note.quote}</blockquote>
                        <div className="pdfreader2-note-content">{note.content}</div>
                    </div>
                ))}
            </div>
        </aside>
    );
}

// PDF Viewer component with highlight and note-taking
function PDFViewer({ fileUrl, notes, onAddNote }: { fileUrl: string, notes: Note[], onAddNote: (note: Omit<Note, 'id'>) => void }) {
    // State for the note input
    const [message, setMessage] = useState('');

    // Highlight plugin setup
    const highlightPluginInstance = highlightPlugin({
        // Renders the 'Add Note' button when user selects text
        renderHighlightTarget: (props) => (
            <button
                className="pdfreader2-highlight-btn"
                style={{ left: `${props.selectionRegion.left}%`, top: `${props.selectionRegion.top + props.selectionRegion.height}%` }}
                onClick={props.toggle}
            >Add Note</button>
        ),
        // Renders the note input popup
        renderHighlightContent: (props) => (
            <div
                className="pdfreader2-highlight-popup"
                style={{ left: `${props.selectionRegion.left}%`, top: `${props.selectionRegion.top + props.selectionRegion.height}%` }}
            >
                {/* Note input */}
                <textarea rows={2} value={message} onChange={e => setMessage(e.target.value)} />
                {/* Add and Cancel buttons */}
                <button onClick={() => {
                    if (message) {
                        // Add note to parent
                        onAddNote({ content: message, highlightAreas: props.highlightAreas, quote: props.selectedText });
                        setMessage(''); // Clear input
                        props.cancel(); // Close popup
                    }
                }}>Add</button>
                <button onClick={props.cancel}>Cancel</button>
            </div>
        ),
        // Renders all highlight overlays for the current page
        renderHighlights: (props) => (
            <>{notes.flatMap(note => note.highlightAreas.filter(a => a.pageIndex === props.pageIndex).map((area, idx) => (
                <div key={idx} style={{ ...props.getCssProperties(area, props.rotation), background: 'yellow', opacity: 0.2 }} />
            )))}</>
        ),
    });

    // Default layout plugin for toolbar, etc.
    const defaultLayoutPluginInstance = defaultLayoutPlugin();
    return (
        // PDF.js worker and viewer
        <Worker workerUrl="https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js">
            <Viewer fileUrl={fileUrl} plugins={[defaultLayoutPluginInstance, highlightPluginInstance]} />
        </Worker>
    );
}

// Main PDFReader component
export default function PDFReader({ src, sendToAI }: any) {
    // State for PDF file URL
    const [fileUrl, setFileUrl] = useState<string>(typeof src === 'string' ? src : '');
    // State for all notes
    const [notes, setNotes] = useState<Note[]>([]);
    // Ref for the PDF container div
    const pdfContainerRef = useRef<HTMLDivElement>(null);

    // State to hold the last selected text
    const [selectedText, setSelectedText] = useState<string | null>(null);

    // Update fileUrl if src changes (handles both string and File)
    useEffect(() => {
        if (typeof src === 'string') setFileUrl(src);
        else {
            const url = URL.createObjectURL(src);
            setFileUrl(url);
            return () => URL.revokeObjectURL(url);
        }
    }, [src]);

    // Effect to handle text selection
    useEffect(() => {
        const handleMouseUp = () => {
            // Only check selection if the PDF container is focused
            const selection = window.getSelection();
            if (selection && selection.toString().trim().length > 0) {
                setSelectedText(selection.toString());
            }
        };
        const container = pdfContainerRef.current;
        if (container) {
            container.addEventListener('mouseup', handleMouseUp);
        }
        return () => {
            if (container) {
                container.removeEventListener('mouseup', handleMouseUp);
            }
        };
    }, []);

    // Handler to add a new note
    const handleAddNote = (note: Omit<Note, 'id'>) => {
        setNotes(prev => [...prev, { ...note, id: prev.length + 1 }]);
    };

    // Layout: sidebar and main viewer
    return (
        <div className="pdfreader2-root">
            {/* Notes sidebar */}
            <PDFNotesSidebar notes={notes} />
            {/* PDF viewer area */}
            <div
                ref={pdfContainerRef}
                className="pdfreader2-viewer-area"
            >
                <PDFViewer fileUrl={fileUrl} notes={notes} onAddNote={handleAddNote} />
                {/* Show the last selected text for demo */}
                {selectedText && (
                    <div className='pdfreader2-selected-root'>
                        <div className="pdfreader2-selected-element">
                            <b>Selected:</b> {selectedText}
                        </div>
                        <div className="pdfreader2-selected-element">
                            <button onClick={() => {

                            }}
                            > Add To Context </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
