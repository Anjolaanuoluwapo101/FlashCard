import { useState, useEffect } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import QuizCreation from '@/components/quiz/quizcreation';
import QuizzesList from '@/components/quiz/quizzeslist';
import { FileText, Layers, Loader2 } from 'lucide-react';
import FileStatusDisplay from '@/components/common/FileStatusDisplay';
import { csrfHeaders } from '@/lib/csrf';

interface ParsedFile {
  id: number;
  file_type: string;
  hash: string;
  original_name: string;
  fileChunkQuestions: Chunk[];
  position?: number;
}

interface Chunk {
  id: number;
  start_position: number;
  stop_position: number;
  format: string;
  summary?: string;
  file_id: number;
  file_name: string;
  file_type: string;
}

// Beyond this many rows the capped list scrolls, so say so.
const SCROLL_HINT_THRESHOLD = 6;

export default function FileListAndChunkGeneration() {
  const [files, setFiles] = useState<ParsedFile[]>([]);
  const [isFetchingFiles, setIsFetchingFiles] = useState(true);
  const [selectedFiles, setSelectedFiles] = useState<Set<number>>(new Set());
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [selectedChunks, setSelectedChunks] = useState<number[]>([]);
  const [loadingChunks, setLoadingChunks] = useState(false);
  const [message, setMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setIsFetchingFiles(true);
    // Read straight from the URL: state set in an earlier effect is still empty here.
    const fileIdsParam = new URLSearchParams(window.location.search).get('file_ids');
    fetch('/file/list', {
      headers: { 'Accept': 'application/json' },
      credentials: 'include',
    })
      .then(res => res.json())
      .then(data => {
        const allFiles: ParsedFile[] = [];
        const addFiles = (arr: Array<Partial<ParsedFile> & { id: number; file_chunk_questions?: Chunk[] }>, type: string) => {
          arr.forEach(f => allFiles.push({
            ...f,
            file_type: `App\\Models\\${type}`,
            original_name: f.original_name || '',
            hash: f.hash || '',
            fileChunkQuestions: f.file_chunk_questions || f.fileChunkQuestions || [],
          }));
        };
        addFiles(data.pdfs || [], 'PDF');
        addFiles(data.ppts || [], 'PPT');
        addFiles(data.pptxs || [], 'PPTX');
        addFiles(data.docs || [], 'DOC');
        addFiles(data.docxs || [], 'DOCX');
        setFiles(allFiles);
        setIsFetchingFiles(false);

        // Auto-select files from URL params
        if (fileIdsParam) {
          const ids = fileIdsParam.split(',').map(Number);
          const filesToSelect = allFiles.filter(f => ids.includes(f.id));
          setSelectedFiles(new Set(filesToSelect.map(f => f.id)));

          // Collect chunks from all selected files
          const allChunks = filesToSelect.flatMap(f => f.fileChunkQuestions || []);
          setChunks(allChunks);
          setSelectedChunks(allChunks.map(c => c.id));

          // Auto-generate chunks if none exist for any selected file
          const filesWithoutChunks = filesToSelect.filter(f => (f.fileChunkQuestions?.length || 0) === 0);
          if (filesWithoutChunks.length > 0) {
            setTimeout(() => {
              filesWithoutChunks.forEach(f => generateChunksForFile(f, true));
            }, 500);
          }
        }
      })
      .catch(() => {
        setMessage('Failed to load files.');
        setIsFetchingFiles(false);
      });
  }, []);

  const toggleFileSelection = (fileId: number) => {
    setSelectedFiles(prev => {
      const next = new Set(prev);
      if (next.has(fileId)) {
        next.delete(fileId);
      } else {
        next.add(fileId);
      }
      return next;
    });
  };

  const isFileSelected = (fileId: number) => selectedFiles.has(fileId);

  const generateChunks = () => {
    if (!selectedFiles.size) return;
    setLoadingChunks(true);
    setMessage('');

    const selectedFileObjs = files.filter(f => selectedFiles.has(f.id));
    const filesToGenerate = selectedFileObjs.filter(f => (f.fileChunkQuestions?.length || 0) === 0);

    if (filesToGenerate.length === 0) {
      // All selected files already have chunks
      const allChunks = selectedFileObjs.flatMap(f => f.fileChunkQuestions || []);
      setChunks(allChunks);
      setSelectedChunks(allChunks.map(c => c.id));
      setLoadingChunks(false);
      setMessage('Chunks already generated for selected files.');
      return;
    }

    // Generate chunks for each file that doesn't have them
    let completed = 0;
    const total = filesToGenerate.length;

    filesToGenerate.forEach(file => {
      fetch('/file/generate-chunks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...csrfHeaders(),
        },
        credentials: 'include',
        body: JSON.stringify({
          file_id: file.id,
          file_type: file.file_type,
        }),
      })
        .then(res => res.json())
        .then(data => {
          completed++;
          if (data.chunks) {
            // Add newly generated chunks to the file
            const updatedFiles = files.map(f => {
              if (f.id === file.id) {
                return { ...f, fileChunkQuestions: data.chunks };
              }
              return f;
            });
            setFiles(updatedFiles);

            // Re-collect all chunks from selected files
            const selectedFileObjs = updatedFiles.filter(f => selectedFiles.has(f.id));
            const allChunks = selectedFileObjs.flatMap(f => f.fileChunkQuestions || []);
            setChunks(allChunks);
            setSelectedChunks(allChunks.map(c => c.id));
          }

          if (completed === total) {
            setLoadingChunks(false);
            setMessage('Chunks generated successfully.');
          }
        })
        .catch(() => {
          completed++;
          if (completed === total) {
            setLoadingChunks(false);
            setMessage('Failed to generate chunks for some files.');
          }
        });
    });
  };

  const toggleChunkSelection = (chunkId: number) => {
    setSelectedChunks(prev => {
      if (prev.includes(chunkId)) {
        return prev.filter(id => id !== chunkId);
      } else {
        return [...prev, chunkId];
      }
    });
  };

  const isChunkSelected = (chunkId: number) => selectedChunks.includes(chunkId);

  const allChunksSelected = chunks.length > 0 && selectedChunks.length === chunks.length;

  // Group by owning document, looked up from the file list: chunk payloads
  // don't reliably carry their file's name or id.
  const chunkGroups = files
    .map(file => {
      const own = new Set((file.fileChunkQuestions || []).map(c => c.id));
      return {
        key: `${file.file_type}-${file.id}`,
        name: file.original_name || 'Unnamed file',
        chunks: chunks.filter(c => own.has(c.id)),
      };
    })
    .filter(group => group.chunks.length > 0);

  const toggleGroup = (ids: number[], allPicked: boolean) => {
    setSelectedChunks(prev => (allPicked ? prev.filter(id => !ids.includes(id)) : [...new Set([...prev, ...ids])]));
  };

  const handleFileToggle = (file: ParsedFile) => {
    toggleFileSelection(file.id);

    if (selectedFiles.has(file.id)) {
      // Deselecting - remove its chunks from chunks list
      const remainingFileObjs = files.filter(f => selectedFiles.has(f.id) && f.id !== file.id);
      const remainingChunks = remainingFileObjs.flatMap(f => f.fileChunkQuestions || []);
      setChunks(remainingChunks);
      setSelectedChunks(selectedChunks.filter(id => remainingChunks.some(c => c.id === id)));
    } else {
      // Selecting - add its chunks
      const fileObj = files.find(f => f.id === file.id);
      if (fileObj && fileObj.fileChunkQuestions && fileObj.fileChunkQuestions.length > 0) {
        const allChunks = [...chunks, ...fileObj.fileChunkQuestions];
        setChunks(allChunks);
      } else if (fileObj) {
        // File has no chunks yet, generate them
        setTimeout(() => generateChunksForFile(fileObj), 500);
      }
    }
  };

  const generateChunksForFile = (file: ParsedFile, forceSelect = false) => {
    fetch('/file/generate-chunks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...csrfHeaders(),
      },
      credentials: 'include',
      body: JSON.stringify({
        file_id: file.id,
        file_type: file.file_type,
      }),
    })
      .then(res => res.json())
      .then(data => {
        if (!data.chunks) {
          setMessage(data.message ?? 'Failed to generate sections.');
          return;
        }
        const newChunks: Chunk[] = data.chunks;
        // Functional updates: this runs after a timeout, so closed-over state is stale.
        setFiles(prev => prev.map(f => (f.id === file.id ? { ...f, fileChunkQuestions: newChunks } : f)));
        setChunks(prev => [...prev.filter(c => !newChunks.some(n => n.id === c.id)), ...newChunks]);
        setSelectedChunks(prev => [...new Set([...prev, ...newChunks.map(c => c.id)])]);
        if (forceSelect) setSelectedFiles(prev => new Set(prev).add(file.id));
      })
      .catch(() => {
        setMessage('Failed to generate chunks.');
      });
  };

  const getFileTypeLabel = (fileType: string) => {
    const type = fileType.split('\\').pop() || fileType;
    return type.toUpperCase();
  };

  const handleQuizCreated = () => {
    setRefreshKey(prev => prev + 1);
    setSelectedChunks([]);
    setSelectedFiles(new Set());
    setChunks([]);
    setFiles(prev => prev.map(f => ({ ...f, fileChunkQuestions: [] })));
  };

  return (
    <AppLayout breadcrumbs={[{ title: 'Quiz Studio', href: '/file/show' }]}>
      <Head title="Quiz Studio" />

      <div className="mx-auto max-w-5xl space-y-10 px-4 py-6 sm:space-y-14 sm:p-8">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold sm:text-3xl">Quiz Studio</h1>
          <p className="max-w-prose text-muted-foreground">
            Turn your documents into quizzes: pick documents, pick sections, then name the quiz.
          </p>
        </header>

        {message && (
          <p className="text-sm text-muted-foreground" role="status" aria-live="polite">{message}</p>
        )}

        <div className="grid gap-10 lg:grid-cols-2 lg:gap-12">
          {/* Step 1: documents */}
          <section className="space-y-4" aria-labelledby="step-documents">
            <div className="space-y-1 border-b pb-3">
              <h2 id="step-documents" className="text-xl font-semibold">1. Choose documents</h2>
              <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
                {selectedFiles.size === 0 ? 'Nothing selected yet.' : `${selectedFiles.size} selected`}
              </p>
            </div>

            <FileStatusDisplay
              isLoading={isFetchingFiles}
              hasFiles={files.length > 0}
              loadingMessage="Loading documents..."
              emptyMessage="No files uploaded yet."
              emptyIcon={FileText}
              statusCardClassName="py-12"
              childrenWrapperClassName=""
            >
              <ul className="max-h-[50vh] divide-y overflow-y-auto border-y sm:max-h-96">
                {files.map(file => {
                  const inputId = `file-${file.file_type}-${file.id}`;
                  const selected = isFileSelected(file.id);
                  return (
                    <li key={inputId}>
                      <label
                        htmlFor={inputId}
                        className={`flex min-h-12 cursor-pointer items-start gap-3 py-3 pr-2 pl-3 transition-colors duration-150 hover:bg-accent/60 ${
                          selected ? 'margin-rule bg-accent/40' : ''
                        }`}
                      >
                        <Checkbox
                          id={inputId}
                          checked={selected}
                          onCheckedChange={() => handleFileToggle(file)}
                          className="mt-1"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{file.original_name || 'Unnamed file'}</span>
                          <span className="block text-sm text-muted-foreground">{getFileTypeLabel(file.file_type)}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </FileStatusDisplay>

            {selectedFiles.size > 0 && (
              <Button type="button" variant="outline" className="min-h-11 w-full sm:w-auto" onClick={generateChunks} disabled={loadingChunks}>
                {loadingChunks && <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />}
                {loadingChunks ? 'Splitting into sections' : 'Split into sections'}
              </Button>
            )}
          </section>

          {/* Step 2: chunks */}
          <section
            className={`space-y-4 ${selectedFiles.size === 0 ? 'opacity-60' : ''}`}
            aria-labelledby="step-sections"
          >
            <div className="space-y-1 border-b pb-3">
              <h2 id="step-sections" className="text-xl font-semibold">2. Choose sections</h2>
              <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
                {chunks.length === 0 ? 'Sections appear once your documents are split.' : `${selectedChunks.length} of ${chunks.length} selected`}
              </p>
            </div>

            {chunks.length > 0 ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-0" onClick={() => setSelectedChunks(chunks.map(c => c.id))} disabled={allChunksSelected}>
                    Select all
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-0" onClick={() => setSelectedChunks([])} disabled={selectedChunks.length === 0}>
                    Clear
                  </Button>
                  {chunks.length > SCROLL_HINT_THRESHOLD && (
                    <span className="text-sm text-muted-foreground">Scroll the list to see all {chunks.length} sections.</span>
                  )}
                </div>

                <div className="max-h-[50vh] overflow-y-auto border-y sm:max-h-96" tabIndex={0} role="group" aria-label="Sections">
                  {chunkGroups.map(group => {
                    const groupIds = group.chunks.map(c => c.id);
                    const pickedCount = groupIds.filter(id => selectedChunks.includes(id)).length;
                    const groupAllPicked = pickedCount === groupIds.length;
                    return (
                      <div key={group.key}>
                        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-muted px-3 py-2">
                          <h3 className="min-w-0 truncate text-sm font-semibold">{group.name}</h3>
                          <button
                            type="button"
                            className="min-h-11 shrink-0 px-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:underline sm:min-h-0"
                            onClick={() => toggleGroup(groupIds, groupAllPicked)}
                          >
                            {groupAllPicked ? 'Clear' : 'Select'} {pickedCount}/{groupIds.length}
                          </button>
                        </div>
                        <ul className="divide-y">
                          {group.chunks.map(chunk => {
                            const inputId = `chunk-${chunk.id}`;
                            const selected = isChunkSelected(chunk.id);
                            return (
                              <li key={chunk.id}>
                                <label
                                  htmlFor={inputId}
                                  className={`flex min-h-12 cursor-pointer items-start gap-3 py-3 pr-2 pl-3 transition-colors duration-150 hover:bg-accent/60 ${
                                    selected ? 'margin-rule bg-accent/40' : ''
                                  }`}
                                >
                                  <Checkbox
                                    id={inputId}
                                    checked={selected}
                                    onCheckedChange={() => toggleChunkSelection(chunk.id)}
                                    className="mt-1"
                                  />
                                  <span className="min-w-0">
                                    <span className="block font-medium">{chunk.summary || `Section ${chunk.id}`}</span>
                                    <span className="block text-sm text-muted-foreground tabular-nums">
                                      characters {chunk.start_position.toLocaleString()} to {chunk.stop_position.toLocaleString()}
                                    </span>
                                  </span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="space-y-2 rounded border border-dashed p-8">
                <Layers className="size-6 text-muted-foreground" aria-hidden="true" />
                <p className="text-muted-foreground">No sections yet. Choose a document and split it first.</p>
              </div>
            )}
          </section>
        </div>

        {/* Step 3: create the quiz */}
        {selectedChunks.length > 0 && (
          <section className="margin-rule space-y-6 rounded border bg-card py-5 pr-4 pl-6 sm:py-6 sm:pr-6 sm:pl-8" aria-labelledby="step-create">
            <h2 id="step-create" className="text-xl font-semibold tabular-nums">
              3. Create the quiz <span className="font-normal text-muted-foreground">({selectedChunks.length} {selectedChunks.length === 1 ? 'section' : 'sections'})</span>
            </h2>
            <QuizCreation chunkIds={selectedChunks} onQuizCreated={handleQuizCreated} />
          </section>
        )}

        {/* Existing quizzes live inside the same container as the steps above */}
        <section className="space-y-4" aria-labelledby="quizzes-heading">
          <div className="border-b pb-3">
            <h2 id="quizzes-heading" className="text-xl font-semibold">Your quizzes</h2>
          </div>
          <QuizzesList key={refreshKey} />
        </section>
      </div>
    </AppLayout>
  );
}
