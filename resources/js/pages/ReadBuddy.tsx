import { useState, useEffect, useCallback, useMemo } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import PDFReader from '@/components/pdf/PDFReader';
import { Card, CardContent } from '@/components/ui/card';
import { FileText, BookOpen, ChevronLeft, Loader2, Folder, Play, Share2 } from 'lucide-react';
import FileStatusDisplay from '@/components/common/FileStatusDisplay';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

// --- TYPES ---

/**
 * Represents a document in the user's library.
 */
interface File {
    id: number;
    file_type: string;
    hash: string;
    original_name: string;
    stored_pdf_file_path?: string;
    fileChunkQuestions: any[];
    module_id?: number;
    module_name?: string;
}

/**
 * ReadBuddy Component: The main dashboard for the PDF library.
 * Allows users to browse their uploaded documents and launch the reader.
 */
export default function ReadBuddy() {
    // --- STATE ---
    const [files, setFiles] = useState<File[]>([]);
    const [selectedFile, setSelectedFile] = useState<File | undefined>();
    const [errorMessage, setErrorMessage] = useState('');
    const [isFetchingFiles, setIsFetchingFiles] = useState(true);
    const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
    const [moduleInfo, setModuleInfo] = useState<Record<string, { module_id: number | null; module_name: string | null }>>({});

    /**
     * fetchFiles: Retrieves the list of all documents from the server.
     * Only PDF files are shown in Read Buddy.
     */
    const fetchFiles = useCallback(async () => {
        setIsFetchingFiles(true);
        setErrorMessage('');

        try {
            const response = await fetch('/file/list', {
                headers: { 'Accept': 'application/json' },
                credentials: 'include',
            });

            if (!response.ok) throw new Error('Failed to reach the library server.');

            const data = await response.json();
            const allFiles: File[] = [];

            /** Helper to flatten PDF file objects from the server response */
            const addFiles = (arr: any[], type: string) => {
                arr.forEach(f => allFiles.push({
                    ...f,
                    file_type: f.file_type || type,
                }));
            };

            // Only PDF files are supported in Read Buddy
            addFiles(data.pdfs || [], 'PDF');

            setFiles(allFiles);
        } catch (err: any) {
            console.error('Library Load Error:', err);
            setErrorMessage(err.message || 'Unable to load documents. Please try again.');
        } finally {
            setIsFetchingFiles(false);
        }
    }, []);

    // Initial load
    useEffect(() => {
        fetchFiles();
    }, [fetchFiles]);

    // --- HANDLERS ---

    /** Launches the reader view for a specific document */
    const handleFileSelect = useCallback(async (file: File) => {
        setErrorMessage('');

        // Fetch signed URL for the PDF
        try {
            const urlResponse = await fetch(`/file/${file.id}/signed-url?file_type=${encodeURIComponent(((file.file_type || '').split('\\').pop() || ''))}`, {
                headers: { 'Accept': 'application/json' },
                credentials: 'include',
            });

            if (urlResponse.ok) {
                const urlData = await urlResponse.json();
                setSignedUrls(prev => ({ ...prev, [file.id]: urlData.url }));
            }
        } catch (err) {
            console.error('Failed to get signed URL:', err);
        }

        // Fetch module info for the file
        try {
            const modResponse = await fetch(`/file/${file.id}/module?file_type=${encodeURIComponent(((file.file_type || '').split('\\').pop() || ''))}`, {
                headers: { 'Accept': 'application/json' },
                credentials: 'include',
            });

            if (modResponse.ok) {
                const modData = await modResponse.json();
                setModuleInfo(prev => ({
                    ...prev,
                    [file.id]: {
                        module_id: modData.module_id ?? null,
                        module_name: modData.module_name ?? null,
                    },
                }));
            }
        } catch (err) {
            console.error('Failed to get module info:', err);
        }

        setSelectedFile(file);
    }, []);

    /** Closes the reader and returns to the library list */
    const handleBackToLibrary = useCallback(() => {
        setSelectedFile(undefined);
    }, []);

    /** Creates a quiz from the selected document's chunks */
    const handleCreateQuizFromDocument = useCallback(() => {
        if (!selectedFile) return;

        const params = new URLSearchParams({
            module_id: String(moduleInfo[selectedFile.id]?.module_id || ''),
            file_ids: String(selectedFile.id),
        });
        window.location.href = `/file/show?${params.toString()}`;
    }, [selectedFile, moduleInfo]);

    // --- MEMOIZED UI BLOCKS ---

    /**
     * Memoizing the file grid prevent re-calculating the entire list
     * unless the files array or loading state actually changes.
     */
    const fileGrid = useMemo(() => (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            <FileStatusDisplay
                isLoading={isFetchingFiles}
                hasFiles={files && files.length > 0}
                loadingMessage="Opening your vault..."
                emptyMessage="Your library is empty."
                emptyIcon={BookOpen}
                emptyCallToAction={
                    <Link href="/file/upload"  className="text-[10px] font-black uppercase tracking-widest text-primary hover:text-blue-700 transition-colors mt-2 block">Upload a file</Link>
                }
                statusCardClassName="col-span-full py-20 rounded-[2rem]"
            >
                {files.map((file) => {
                    const module = moduleInfo[file.id];
                    return (
                        <Card
                            key={`${file.file_type}-${file.id}`}
                            className="cursor-pointer border-slate-200 hover:border-primary hover:shadow-lg transition-all group overflow-hidden rounded-[1.5rem] animate-in fade-in slide-in-from-bottom-2 duration-300"
                            onClick={() => handleFileSelect(file)}
                        >
                            <div className="h-2 w-full bg-slate-100 group-hover:bg-primary transition-colors"></div>
                            <CardContent className="p-6 flex flex-col gap-4">
                                <div className="w-12 h-12 bg-blue-50 text-primary rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <FileText className="w-6 h-6" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-bold text-slate-800 truncate text-lg" title={file.original_name}>
                                        {file.original_name || 'Unnamed Document'}
                                    </h3>
                                    <div className="flex items-center gap-2 mt-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                                            {(file.file_type || '').split('\\').pop()}
                                        </span>
                                        {module?.module_name && (
                                            <Badge variant="outline" className="text-xs">
                                                {module.module_name}
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </FileStatusDisplay>
        </div>
    ), [files, isFetchingFiles, handleFileSelect, moduleInfo]);

    return (
        <AppLayout breadcrumbs={[{ title: 'Read Buddy', href: '/read-buddy' }]}>
            <Head title={selectedFile ? `Reading: ${selectedFile.original_name}` : "Read Buddy"} />
            
            <div className="flex flex-col h-[calc(100vh-65px)] w-full font-sans">
                {/* ERROR BANNER */}
                {errorMessage && (
                    <div className="p-4 bg-red-50 text-red-700 border-b border-red-200 text-center font-bold text-sm w-full shrink-0 animate-in slide-in-from-top duration-300">
                        {errorMessage}
                    </div>
                )}

                {!selectedFile ? (
                    // --- LIBRARY VIEW ---
                    <div className="max-w-7xl mx-auto p-8 space-y-8 w-full overflow-y-auto custom-scrollbar animate-in fade-in duration-500">
                        <header className="flex flex-col gap-2 mb-8">
                            <div className="flex items-center gap-3">
                                <div className="bg-primary text-white p-3 rounded-xl shadow-lg">
                                    <BookOpen className="w-8 h-8" />
                                </div>
                                <div>
                                    <h1 className="text-3xl font-black text-slate-800 tracking-tight">Library</h1>
                                    <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Select a document to begin your session</p>
                                </div>
                            </div>
                        </header>

                        {fileGrid}
                    </div>
                ) : (
                    // --- READER VIEW ---
                    <div className="flex flex-col flex-1 h-full w-full animate-in fade-in duration-300">
                        {/* Session Header */}
                        <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shrink-0 shadow-sm z-10">
                            <div className="flex items-center gap-4 min-w-0">
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={handleBackToLibrary}
                                    className="text-slate-600 hover:text-primary font-bold text-xs rounded-xl border-slate-200 hover:border-primary shadow-sm"
                                >
                                    <ChevronLeft className="w-4 h-4 mr-1" /> Back to Library
                                </Button>
                                <div className="h-6 w-px bg-slate-200 hidden sm:block"></div>
                                <div className="flex items-center gap-3 min-w-0 bg-blue-50/50 px-4 py-1.5 rounded-lg border border-blue-100 hidden sm:flex">
                                    <FileText className="w-4 h-4 text-primary shrink-0" />
                                    <span className="font-bold text-slate-700 truncate text-sm">
                                        {selectedFile.original_name}
                                    </span>
                                    {moduleInfo[selectedFile.id]?.module_name && (
                                        <div className="flex items-center gap-1 ml-2">
                                            <Folder className="w-3 h-3 text-slate-400 shrink-0" />
                                            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">
                                                {moduleInfo[selectedFile.id].module_name}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button 
                                    variant="outline" 
                                    size="sm"
                                    onClick={handleCreateQuizFromDocument}
                                    className="text-slate-600 hover:text-primary font-bold text-xs rounded-xl border-slate-200 hover:border-primary shadow-sm"
                                >
                                    <Play className="w-3 h-3 mr-1" />
                                    Create Quiz
                                </Button>
                                <Button 
                                    variant="outline" 
                                    size="sm"
                                    className="text-slate-600 hover:text-primary font-bold text-xs rounded-xl border-slate-200 hover:border-primary shadow-sm"
                                >
                                    <Share2 className="w-3 h-3 mr-1" />
                                    Share
                                </Button>
                            </div>
                        </div>
                        
                        {/* PDF Container */}
                        <div className="flex-1 w-full relative overflow-hidden bg-slate-50/30">
                            {signedUrls[selectedFile.id] ? (
                                <PDFReader 
                                    src={signedUrls[selectedFile.id]} 
                                    pdfKey={selectedFile.id.toString()} 
                                />
                            ) : (
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 p-8 text-center bg-white">
                                    <BookOpen className="w-16 h-16 text-slate-200 mb-4" />
                                    <p className="text-lg font-medium text-slate-500">Loading document...</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
