import { useState, useEffect, useCallback } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import PDFReader from '@/components/pdf/PDFReader';
import { FileText, BookOpen, ChevronLeft, Loader2, Play } from 'lucide-react';
import FileStatusDisplay from '@/components/common/FileStatusDisplay';
import { Button } from '@/components/ui/button';

interface File {
    id: number;
    file_type: string;
    hash: string;
    original_name: string;
    stored_pdf_file_path?: string;
    fileChunkQuestions: unknown[];
    module_id?: number;
    module_name?: string;
}

interface ModuleInfo {
    module_id: number | null;
    module_name: string | null;
}

// Models arrive as 'App\\Models\\PDF'; the endpoints want the short name.
const shortType = (fileType: string) => (fileType || '').split('\\').pop() || '';

/**
 * Library of the user's PDFs, with an in-page reader.
 * Only PDFs are listed because the reader renders PDFs.
 */
export default function ReadBuddy() {
    const [files, setFiles] = useState<File[]>([]);
    const [selectedFile, setSelectedFile] = useState<File | undefined>();
    const [errorMessage, setErrorMessage] = useState('');
    const [isFetchingFiles, setIsFetchingFiles] = useState(true);
    const [openingId, setOpeningId] = useState<number | null>(null);
    const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
    const [moduleInfo, setModuleInfo] = useState<Record<string, ModuleInfo>>({});

    const fetchFiles = useCallback(async () => {
        setIsFetchingFiles(true);
        setErrorMessage('');

        try {
            const response = await fetch('/file/list', {
                headers: { 'Accept': 'application/json' },
                credentials: 'include',
            });

            if (!response.ok) throw new Error('Could not reach the library. Please try again.');

            const data = await response.json();
            const pdfs: File[] = (data.pdfs || []).map((f: File) => ({ ...f, file_type: f.file_type || 'PDF' }));
            setFiles(pdfs);
        } catch (err) {
            console.error('Library load error:', err);
            setErrorMessage(err instanceof Error ? err.message : 'Unable to load documents. Please try again.');
        } finally {
            setIsFetchingFiles(false);
        }
    }, []);

    useEffect(() => {
        fetchFiles();
    }, [fetchFiles]);

    const handleFileSelect = useCallback(async (file: File) => {
        setErrorMessage('');
        setOpeningId(file.id);
        const type = encodeURIComponent(shortType(file.file_type));

        try {
            const urlResponse = await fetch(`/file/${file.id}/signed-url?file_type=${type}`, {
                headers: { 'Accept': 'application/json' },
                credentials: 'include',
            });

            if (urlResponse.ok) {
                const urlData = await urlResponse.json();
                setSignedUrls(prev => ({ ...prev, [file.id]: urlData.url }));
            } else {
                setErrorMessage('Could not open that document.');
            }
        } catch (err) {
            console.error('Failed to get signed URL:', err);
            setErrorMessage('Could not open that document.');
        }

        try {
            const modResponse = await fetch(`/file/${file.id}/module?file_type=${type}`, {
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

        setOpeningId(null);
        setSelectedFile(file);
    }, []);

    const handleBackToLibrary = useCallback(() => {
        setSelectedFile(undefined);
    }, []);

    const handleCreateQuizFromDocument = useCallback(() => {
        if (!selectedFile) return;

        const params = new URLSearchParams({
            module_id: String(moduleInfo[selectedFile.id]?.module_id || ''),
            file_ids: String(selectedFile.id),
        });
        window.location.href = `/file/show?${params.toString()}`;
    }, [selectedFile, moduleInfo]);

    return (
        <AppLayout breadcrumbs={[{ title: 'Read Buddy', href: '/read-buddy' }]}>
            <Head title={selectedFile ? `Reading: ${selectedFile.original_name}` : 'Read Buddy'} />

            <div className="flex h-[calc(100dvh-65px)] w-full flex-col">
                {errorMessage && (
                    <p className="margin-rule shrink-0 border-b bg-card py-3 pl-6 font-medium text-destructive" role="alert">
                        {errorMessage}
                    </p>
                )}

                {!selectedFile ? (
                    <div className="mx-auto w-full max-w-4xl space-y-6 overflow-y-auto px-4 py-6 sm:space-y-8 sm:p-8">
                        <header className="space-y-1">
                            <h1 className="text-2xl font-bold sm:text-3xl">Library</h1>
                            <p className="text-muted-foreground">Open a PDF to read it, or turn it into a quiz.</p>
                        </header>

                        <FileStatusDisplay
                            isLoading={isFetchingFiles}
                            hasFiles={files.length > 0}
                            loadingMessage="Loading your library"
                            emptyMessage="Your library is empty."
                            emptyIcon={BookOpen}
                            emptyCallToAction={
                                <Link href="/file/upload" className="inline-block font-medium text-primary underline underline-offset-4">
                                    Upload your first document
                                </Link>
                            }
                            statusCardClassName="py-12"
                        >
                            <ul className="divide-y border-y">
                                {files.map((file) => {
                                    const moduleName = moduleInfo[file.id]?.module_name;
                                    const opening = openingId === file.id;
                                    return (
                                        <li key={`${file.file_type}-${file.id}`}>
                                            <button
                                                type="button"
                                                onClick={() => handleFileSelect(file)}
                                                disabled={openingId !== null}
                                                className="flex min-h-16 w-full items-center gap-3 py-3 pr-2 pl-2 text-left sm:gap-4 sm:pl-3 transition-colors duration-150 hover:bg-accent/60 focus-visible:bg-accent/60 disabled:opacity-60"
                                            >
                                                {opening ? (
                                                    <Loader2 className="size-5 shrink-0 text-muted-foreground motion-safe:animate-spin" aria-hidden="true" />
                                                ) : (
                                                    <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                                                )}
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate font-medium">{file.original_name || 'Unnamed document'}</span>
                                                    <span className="block text-sm text-muted-foreground">
                                                        {shortType(file.file_type).toUpperCase()}
                                                        {moduleName ? ` · ${moduleName}` : ''}
                                                    </span>
                                                </span>
                                                <span className="shrink-0 text-sm font-medium text-primary">{opening ? 'Opening' : 'Read'}</span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </FileStatusDisplay>
                    </div>
                ) : (
                    <div className="flex h-full w-full flex-1 flex-col">
                        <div className="flex shrink-0 items-center justify-between gap-2 border-b bg-background px-3 py-2 sm:gap-4 sm:px-6 sm:py-3">
                            <div className="flex min-w-0 items-center gap-2 sm:gap-4">
                                <Button variant="outline" size="sm" className="min-h-11 shrink-0 sm:min-h-0" onClick={handleBackToLibrary} aria-label="Back to library">
                                    <ChevronLeft aria-hidden="true" /> <span className="hidden sm:inline">Library</span>
                                </Button>
                                <div className="min-w-0">
                                    <p className="truncate font-medium">{selectedFile.original_name}</p>
                                    {moduleInfo[selectedFile.id]?.module_name && (
                                        <p className="truncate text-sm text-muted-foreground">{moduleInfo[selectedFile.id].module_name}</p>
                                    )}
                                </div>
                            </div>
                            <Button size="sm" className="min-h-11 shrink-0 sm:min-h-0" onClick={handleCreateQuizFromDocument}>
                                <Play aria-hidden="true" /> Create quiz
                            </Button>
                        </div>

                        <div className="relative flex-1 overflow-hidden bg-muted/30">
                            {signedUrls[selectedFile.id] ? (
                                <PDFReader src={signedUrls[selectedFile.id]} pdfKey={selectedFile.id.toString()} />
                            ) : (
                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-8 text-center">
                                    <BookOpen className="size-6 text-muted-foreground" aria-hidden="true" />
                                    <p className="text-muted-foreground">This document could not be loaded.</p>
                                    <Button variant="outline" size="sm" onClick={() => handleFileSelect(selectedFile)}>Try again</Button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
