import { useEffect, useState, useRef } from 'react';
import { Viewer, Worker } from '@react-pdf-viewer/core';
import { defaultLayoutPlugin } from '@react-pdf-viewer/default-layout';
import { highlightPlugin, HighlightArea, SelectionData } from '@react-pdf-viewer/highlight';
import '@react-pdf-viewer/core/lib/styles/index.css';
import '@react-pdf-viewer/default-layout/lib/styles/index.css';
import '@react-pdf-viewer/highlight/lib/styles/index.css';
import '../../../css/PDFReader2.css';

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
        // Sidebar container
        <aside style={{ width: 320, minWidth: 200, maxWidth: 400, borderRight: '1px solid #ccc', background: '#fafafa', height: '100%', boxSizing: 'border-box', padding: 16, display: 'flex', flexDirection: 'column' }}>
            {/* Sidebar title */}
            <h4 style={{ margin: '0 0 16px 0', fontWeight: 600 }}>Notes</h4>
            {/* Notes list */}
            <div style={{ flex: 1, overflowY: 'auto' }}>
                {/* Show message if no notes */}
                {notes.length === 0 && <div style={{ color: '#888' }}>No notes yet.</div>}
                {/* Render each note */}
                {notes.map(note => (
                    <div key={note.id} style={{ marginBottom: 16, padding: 12, background: '#fff', border: '1px solid #eee', borderRadius: 6 }}>
                        {/* Highlighted quote */}
                        <blockquote style={{ margin: 0, fontSize: 13, color: '#555', borderLeft: '3px solid #007bff', paddingLeft: 10 }}>{note.quote}</blockquote>
                        {/* User's note */}
                        <div style={{ fontSize: 15, marginTop: 8 }}>{note.content}</div>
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
                style={{ position: 'absolute', left: `${props.selectionRegion.left}%`, top: `${props.selectionRegion.top + props.selectionRegion.height}%`, zIndex: 1000 }}
                onClick={props.toggle}
            >Add Note</button>
        ),
        // Renders the note input popup
        renderHighlightContent: (props) => (
            <div style={{ position: 'absolute', left: `${props.selectionRegion.left}%`, top: `${props.selectionRegion.top + props.selectionRegion.height}%`, zIndex: 1001, background: '#fff', border: '1px solid #ccc', padding: 8 }}>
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
export default function PDFReader({ src }: PdfReaderProps) {
    // State for PDF file URL
    const [fileUrl, setFileUrl] = useState<string>(typeof src === 'string' ? src : '');
    // State for all notes
    const [notes, setNotes] = useState<Note[]>([]);
    // Update fileUrl if src changes (handles both string and File)
    useEffect(() => {
        if (typeof src === 'string') setFileUrl(src);
        else {
            const url = URL.createObjectURL(src);
            setFileUrl(url);
            return () => URL.revokeObjectURL(url);
        }
    }, [src]);
    // Handler to add a new note
    const handleAddNote = (note: Omit<Note, 'id'>) => {
        setNotes(prev => [...prev, { ...note, id: prev.length + 1 }]);
    };
    // Layout: sidebar and main viewer
    return (
        <div style={{ display: 'flex', width: '100vw', height: '100vh', minHeight: 0 }}>
            {/* Notes sidebar */}
            <PDFNotesSidebar notes={notes} />
            {/* PDF viewer area */}
            <div style={{ flex: 1, minWidth: 0, minHeight: 0, background: '#222' }}>
                <PDFViewer fileUrl={fileUrl} notes={notes} onAddNote={handleAddNote} />
            </div>
        </div>
    );
}
