import { useEffect, useState, useRef } from 'react';
import { Viewer, Worker } from '@react-pdf-viewer/core';
import { defaultLayoutPlugin } from '@react-pdf-viewer/default-layout';
import { highlightPlugin, HighlightArea, SelectionData, Trigger } from '@react-pdf-viewer/highlight';
import '@react-pdf-viewer/core/lib/styles/index.css';
import '@react-pdf-viewer/default-layout/lib/styles/index.css';
import '@react-pdf-viewer/highlight/lib/styles/index.css';
import '../../../css/PDFReader.css';
import { Factory } from 'lucide-react';
import FactoryAI from '../thirdpartyapis/FactoryAI';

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
        <aside>
            <h4>Notes</h4>
            <div>
                {notes.length === 0 && <div>No notes yet.</div>}
                {notes.map(note => (
                    <div key={note.id}>
                        <blockquote>{note.quote}</blockquote>
                        <div>{note.content}</div>
                    </div>
                ))}
            </div>
        </aside>
    );
}

// PDF Viewer component with highlight and note-taking
function PDFViewer({ fileUrl, notes, onAddNote }: { fileUrl: string, notes: Note[], onAddNote: (note: Omit<Note, 'id'>) => void }) {
    const [message, setMessage] = useState('');

    const highlightPluginInstance = highlightPlugin({
        renderHighlightTarget: (props) => (
            <button
                style={{
                    position: 'absolute',
                    zIndex: 1000,
                    left: `${props.selectionRegion.left}%`,
                    top: `${props.selectionRegion.top + props.selectionRegion.height}%`,
                    backgroundColor: '#facc15', // yellow-400
                    border: 'none',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                }}
                onClick={props.toggle}
            >
                Add Note
            </button>
        ),
        renderHighlightContent: (props) => (
            <div
                style={{
                    position: 'absolute',
                    zIndex: 1000,
                    left: `${props.selectionRegion.left}%`,
                    top: `${props.selectionRegion.top + props.selectionRegion.height}%`,
                    backgroundColor: 'white',
                    border: '1px solid #d1d5db', // gray-300
                    padding: '8px',
                    borderRadius: '4px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                }}
            >
                <textarea rows={2} value={message} onChange={e => setMessage(e.target.value)} />
                <button onClick={() => {
                    if (message) {
                        onAddNote({ content: message, highlightAreas: props.highlightAreas, quote: props.selectedText });
                        setMessage('');
                        props.cancel();
                    }
                }}>Add</button>
                <button onClick={props.cancel}>Cancel</button>
            </div>
        ),
        renderHighlights: (props) => (
            <>
                {notes.flatMap(note => note.highlightAreas.filter(a => a.pageIndex === props.pageIndex).map((area, idx) => (
                    <div key={idx} style={{ ...props.getCssProperties(area, props.rotation), background: 'yellow', opacity: 0.2 }} />
                )))}
            </>
        ),
    });

    const defaultLayoutPluginInstance = defaultLayoutPlugin();
    return (
        <Worker workerUrl="https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js">
            <Viewer fileUrl={fileUrl} plugins={[defaultLayoutPluginInstance, highlightPluginInstance]} />
        </Worker>
    );
}

// Main PDFReader component
interface PDFReaderProps {
    src: string | File;
}

export default function PDFReader({ src }: PDFReaderProps) {
    const [fileUrl, setFileUrl] = useState<string>(typeof src === 'string' ? src : '');
    const [notes, setNotes] = useState<Note[]>([]);
    const pdfContainerRef = useRef<HTMLDivElement>(null);
    const [selectedText, setSelectedText] = useState<string | null>(null);
    const [showAIResults, setShowAIResults] = useState(false);

    useEffect(() => {
        if (typeof src === 'string') setFileUrl(src);
        else {
            const url = URL.createObjectURL(src);
            setFileUrl(url);
            return () => URL.revokeObjectURL(url);
        }
    }, [src]);

    useEffect(() => {
        const handleMouseUp = () => {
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

    const handleAddNote = (note: Omit<Note, 'id'>) => {
        setNotes(prev => [...prev, { ...note, id: prev.length + 1 }]);
    };

    return (
        <div style={{ display: 'flex', height: '100vh', width: '100vw' }}>
            <aside style={{
                width: '300px',
                borderRight: '1px solid #ddd',
                padding: '16px',
                overflowY: 'auto',
                boxSizing: 'border-box',
            }}>
                <PDFNotesSidebar notes={notes} />
            </aside>
            <main style={{ flex: 1, padding: '16px', boxSizing: 'border-box', overflowY: 'auto' }}>
                <div ref={pdfContainerRef} style={{ height: 'calc(100vh - 64px)', overflowY: 'auto' }}>
                    <PDFViewer fileUrl={fileUrl} notes={notes} onAddNote={handleAddNote} />
                </div>
                <div style={{ marginTop: '16px' }}>
                    {selectedText && (
                        <div>
                            <label>Selected Text:</label>
                            <textarea
                                value={selectedText}
                                onChange={(e) => setSelectedText(e.target.value)}
                                placeholder="Selected text will appear here..."
                                style={{ width: '100%', minHeight: '100px', marginBottom: '8px' }}
                            />
                            <button onClick={() => {
                                if (selectedText.trim()) {
                                    setShowAIResults(true);
                                }
                            }}>
                                Send to AI
                            </button>
                            <button onClick={() => setSelectedText('')} style={{ marginLeft: '8px' }}>
                                Clear
                            </button>
                        </div>
                    )}
                    {showAIResults && (
                        <FactoryAI aiModelName='Gemini' prompt={selectedText} />
                    )}
                </div>
            </main>
        </div>
    );
}
