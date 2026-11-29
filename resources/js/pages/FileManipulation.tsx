import { useState, useEffect } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import QuizCreation from '@/components/quiz/quizcreation';
import QuizzesList from '@/components/quiz/quizzeslist';
import { FileText, Layers, CheckCircle2, List, Loader2, Folder, Copy, Share2 } from 'lucide-react';
import FileStatusDisplay from '@/components/common/FileStatusDisplay';
import { Badge } from '@/components/ui/badge';

interface File {
  id: number;
  file_type: string;
  hash: string;
  original_name: string;
  fileChunkQuestions: Chunk[];
  position?: number;
}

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

export default function FileListAndChunkGeneration() {
  const [files, setFiles] = useState<ParsedFile[]>([]);
  const [isFetchingFiles, setIsFetchingFiles] = useState(true);
  const [selectedFiles, setSelectedFiles] = useState<Set<number>>(new Set());
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [selectedChunks, setSelectedChunks] = useState<number[]>([]);
  const [loadingChunks, setLoadingChunks] = useState(false);
  const [message, setMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [urlParams, setUrlParams] = useState<{ module_id?: string; file_ids?: string }>({});

  useEffect(() => {
    // Parse URL query params
    const params = new URLSearchParams(window.location.search);
    const module_id = params.get('module_id');
    const file_ids = params.get('file_ids');
    setUrlParams({ module_id: module_id || undefined, file_ids: file_ids || undefined });
  }, []);

  useEffect(() => {
    setIsFetchingFiles(true);
    fetch('/file/list', {
      headers: { 'Accept': 'application/json' },
      credentials: 'include',
    })
      .then(res => res.json())
      .then(data => {
        const allFiles: ParsedFile[] = [];
        const addFiles = (arr: any[], type: string) => {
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
        if (urlParams.file_ids) {
          const ids = urlParams.file_ids.split(',').map(Number);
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
              filesWithoutChunks.forEach(f => generateChunksForFile(f));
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
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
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

  const generateChunksForFile = (file: ParsedFile) => {
    fetch('/file/generate-chunks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
      },
      credentials: 'include',
      body: JSON.stringify({
        file_id: file.id,
        file_type: file.file_type,
      }),
    })
      .then(res => res.json())
      .then(data => {
        if (data.chunks) {
          const updatedFiles = files.map(f => {
            if (f.id === file.id) {
              return { ...f, fileChunkQuestions: data.chunks };
            }
            return f;
          });
          setFiles(updatedFiles);

          if (selectedFiles.has(file.id)) {
            const allChunks = [...chunks, ...data.chunks];
            setChunks(allChunks);
            setSelectedChunks(allChunks.map(c => c.id));
          }
        }
      })
      .catch(() => {
        setMessage('Failed to generate chunks.');
      });
  };

  const getFileTypeLabel = (fileType: string) => {
    const type = fileType.split('\\').pop() || fileType;
    return type.toUpperCase();
  };

  return (
    <AppLayout breadcrumbs={[{ title: 'Manage Files', href: '/file/show' }]}>
      <Head title="Files and Quiz Creation" />

      <div className="max-w-7xl mx-auto p-8 space-y-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Quiz Creation Studio</h1>
          <p className="text-slate-500">Transform your documents into interactive learning material.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Step 1: Select Files */}
          <div className="lg:col-span-1 space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-primary text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold">1</div>
              <h2 className="text-xl font-bold text-slate-800">Select Documents</h2>
            </div>

            <div className="space-y-3">
              <FileStatusDisplay
                isLoading={isFetchingFiles}
                hasFiles={files.length > 0}
                loadingMessage="Loading documents..."
                emptyMessage="No files uploaded yet."
                emptyIcon={FileText}
                statusCardClassName="py-12"
                childrenWrapperClassName="space-y-3"
              >
                {files.map(file => (
                  <Card
                    key={`${file.file_type}-${file.id}`}
                    className={`cursor-pointer transition-all border-slate-200 hover:border-primary/50 ${isFileSelected(file.id) ? 'ring-2 ring-primary border-primary bg-blue-50/30' : 'hover:bg-slate-50'}`}
                    onClick={() => handleFileToggle(file)}
                  >
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className={`p-2 rounded-lg ${isFileSelected(file.id) ? 'bg-primary text-white' : 'bg-slate-100 text-slate-400'}`}>
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-700 truncate text-sm">{file.original_name || 'Unnamed File'}</p>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{getFileTypeLabel(file.file_type)}</p>
                      </div>
                      {isFileSelected(file.id) && (
                        <CheckCircle2 className="text-primary w-5 h-5" />
                      )}
                    </CardContent>
                  </Card>
                ))}
              </FileStatusDisplay>

              {selectedFiles.size > 0 && (
                <div className="pt-4 animate-in fade-in slide-in-from-top-2">
                  <Button
                    onClick={generateChunks}
                    disabled={loadingChunks}
                    className="w-full bg-primary hover:bg-primary/90 text-white font-bold h-12 rounded-xl"
                  >
                    {loadingChunks ? 'Generating Chunks...' : 'Generate Chunks for Selected'}
                  </Button>
                  <p className="text-[10px] text-slate-500 mt-2">
                    {selectedFiles.size} file(s) selected
                  </p>
                </div>
              )}
            </div>

            {/* Step 2: Select Chunks */}
            <div className={`lg:col-span-1 space-y-6 transition-opacity duration-300 ${!selectedFiles.size ? 'opacity-30 pointer-events-none' : 'opacity-100'}`}>
              <div className="flex items-center gap-3 mb-2">
                <div className={`bg-primary text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold ${chunks.length === 0 ? 'bg-slate-300' : ''}`}>2</div>
                <h2 className="text-xl font-bold text-slate-800">Select Chunks</h2>
              </div>

              {chunks.length > 0 ? (
                <Card className="border-slate-200 shadow-sm overflow-hidden max-h-[600px] overflow-y-auto">
                  <CardHeader className="bg-slate-50/50 border-b border-slate-100 p-4">
                    <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                      <Layers className="w-5 h-5 text-primary" />
                      Available Chunks ({chunks.length})
                    </CardTitle>
                    <CardDescription>Select specific sections to include in your quiz.</CardDescription>
                  </CardHeader>
                  <CardContent className="p-4">
                    <div className="grid grid-cols-1 gap-3">
                      {chunks.map(chunk => (
                        <div
                          key={chunk.id}
                          className={`flex items-start p-3 border rounded-xl transition-all cursor-pointer hover:bg-slate-50 group ${isChunkSelected(chunk.id) ? 'border-primary bg-blue-50 ring-1 ring-primary' : 'border-slate-200'}`}
                          onClick={() => toggleChunkSelection(chunk.id)}
                        >
                          <Checkbox
                            id={`chunk-${chunk.id}`}
                            checked={isChunkSelected(chunk.id)}
                            onCheckedChange={() => toggleChunkSelection(chunk.id)}
                            className="mt-1 border-slate-300 data-[state=checked]:bg-primary"
                          />
                          <div className="ml-3 flex-1 min-w-0">
                            <label htmlFor={`chunk-${chunk.id}`} className="font-bold text-slate-700 cursor-pointer group-hover:text-primary transition-colors block text-sm">
                              {chunk.summary || `Section ${chunk.id}`}
                            </label>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                              {chunk.file_name || ''} • Range: {chunk.start_position.toLocaleString()} - {chunk.stop_position.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="bg-slate-100 rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center">
                  <Layers className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-400 font-medium">No chunks available. Generate chunks first.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 3: Quiz Creation */}
        <div className="lg:col-span-3 space-y-6">
          {selectedChunks.length > 0 && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <Card className="border-primary/20 shadow-md bg-white overflow-hidden ring-1 ring-primary/10">
                <CardHeader className="bg-blue-50/50 border-b border-blue-100">
                  <CardTitle className="text-lg font-bold text-primary flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" />
                    Step 3: Finalize Quiz ({selectedChunks.length} chunk(s) selected)
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-8">
                  <QuizCreation
                    chunkIds={selectedChunks}
                    onQuizCreated={() => {
                      setRefreshKey(prev => prev + 1);
                      setSelectedChunks([]);
                      setSelectedFiles(new Set());
                      setChunks([]);
                      setFiles(prev => prev.map(f => ({ ...f, fileChunkQuestions: [] })));
                    }}
                  />
                </CardContent>
              </Card>
            </div>
          )}
          {selectedFiles.size > 0 && selectedChunks.length === 0 && (
            <div className="bg-slate-100 rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center">
              <Layers className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-400 font-medium">Select chunks from your documents to create a quiz.</p>
            </div>
          )}
        </div>
      </div>

      {/* Available Quizzes List */}
      <div className="pt-10 border-t border-slate-200">
        <header className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="bg-slate-800 text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold">
              <List className="w-4 h-4" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">Your Generated Quizzes</h2>
          </div>
        </header>
        <QuizzesList key={refreshKey} />
      </div>
    </AppLayout>
  );
}
