import { useState, useEffect, useCallback } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import QuizCreation from '@/components/quiz/quizcreation';
import QuizzesList from '@/components/quiz/quizzeslist';
import { FileText, Layers, CheckCircle2, List, Loader2, Folder } from 'lucide-react';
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

interface Chunk {
  id: number;
  start_position: number;
  stop_position: number;
  format: string;
  summary?: string;
}

interface ParsedFile {
  id: number;
  file_type: string;
  hash: string;
  original_name: string;
  fileChunkQuestions: Chunk[];
  position?: number;
}

export default function FileListAndChunkGeneration() {
  const [files, setFiles] = useState<ParsedFile[]>([]);
  const [isFetchingFiles, setIsFetchingFiles] = useState(true);
  const [selectedFile, setSelectedFile] = useState<ParsedFile | null>(null);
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
          if (filesToSelect.length > 0) {
            // Select the first file
            setSelectedFile(filesToSelect[0]);
            setChunks(filesToSelect[0].fileChunkQuestions || []);
            setSelectedChunks(filesToSelect[0].fileChunkQuestions?.map(c => c.id) || []);
            // Auto-generate chunks if none exist
            if ((filesToSelect[0].fileChunkQuestions?.length || 0) === 0) {
              setTimeout(() => generateChunks(), 500);
            }
          }
        }
      })
      .catch(() => {
        setMessage('Failed to load files.');
        setIsFetchingFiles(false);
      });
  }, []);

  const generateChunks = () => {
    if (!selectedFile) return;
    setLoadingChunks(true);
    setMessage('');
    fetch('/file/generate-chunks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
      },
      credentials: 'include',
      body: JSON.stringify({
        file_id: selectedFile.id,
        file_type: selectedFile.file_type,
      }),
    })
      .then(res => res.json())
      .then(data => {
        if (data.chunks) {
          setChunks(data.chunks);
          setSelectedChunks([]);
          setMessage('Chunks generated successfully.');
        } else {
          setMessage(data.message || 'No chunks generated.');
        }
        setLoadingChunks(false);
      })
      .catch(() => {
        setMessage('Failed to generate chunks.');
        setLoadingChunks(false);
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

  const handleFileSelect = (file: ParsedFile) => {
    if (selectedFile?.id === file.id && selectedFile?.file_type === file.file_type) {
      setSelectedFile(null);
      setChunks([]);
      setSelectedChunks([]);
    } else {
      setSelectedFile(file);
      setChunks(file.fileChunkQuestions || []);
      setSelectedChunks([]);
      // Auto-generate chunks if file has none
      if ((file.fileChunkQuestions?.length || 0) === 0) {
        setTimeout(() => generateChunks(), 500);
      }
    }
  };

  return (
    <AppLayout breadcrumbs={[{ title: 'Manage Files', href: '/file/show' }]}>
      <Head title="Files and Quiz Creation" />

      <div className="max-w-7xl mx-auto p-8 space-y-10">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Quiz Creation Studio</h1>
          <p className="text-slate-500">Transform your documents into interactive learning material.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* Step 1: Select File */}
          <div className="lg:col-span-1 space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-primary text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold">1</div>
              <h2 className="text-xl font-bold text-slate-800">Select Document</h2>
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
                    className={`cursor-pointer transition-all border-slate-200 hover:border-primary/50 ${selectedFile?.id === file.id && selectedFile?.file_type === file.file_type ? 'ring-2 ring-primary border-primary bg-blue-50/30' : 'hover:bg-slate-50'}`}
                    onClick={() => handleFileSelect(file)}
                  >
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className={`p-2 rounded-lg ${selectedFile?.id === file.id && selectedFile?.file_type === file.file_type ? 'bg-primary text-white' : 'bg-slate-100 text-slate-400'}`}>
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-700 truncate text-sm">{file.original_name || 'Unnamed File'}</p>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{file.file_type.split('\\').pop()}</p>
                      </div>
                      {selectedFile?.id === file.id && selectedFile?.file_type === file.file_type && (
                        <CheckCircle2 className="text-primary w-5 h-5" />
                      )}
                    </CardContent>
                  </Card>
                ))}
              </FileStatusDisplay>

              {selectedFile && chunks.length === 0 && (
                <div className="pt-4 animate-in fade-in slide-in-from-top-2">
                  <Button
                    onClick={generateChunks}
                    disabled={loadingChunks}
                    className="w-full bg-primary hover:bg-primary/90 text-white font-bold h-12 rounded-xl"
                  >
                    {loadingChunks ? 'Analyzing Document...' : 'Analyze & Generate Chunks'}
                  </Button>
                </div>
              )}
            </div>

            {/* Step 2: Select Chunks */}
            <div className={`lg:col-span-2 space-y-6 transition-opacity duration-300 ${!selectedFile ? 'opacity-30 pointer-events-none' : 'opacity-100'}`}>
              <div className="flex items-center gap-3 mb-2">
                <div className={`bg-primary text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold ${chunks.length === 0 ? 'bg-slate-300' : ''}`}>2</div>
                <h2 className="text-xl font-bold text-slate-800">Configure Quiz</h2>
              </div>

              {chunks.length > 0 ? (
                <Card className="border-slate-200 shadow-sm overflow-hidden">
                  <CardHeader className="bg-slate-50/50 border-b border-slate-100">
                    <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                      <Layers className="w-5 h-5 text-primary" />
                      Available Chunks
                    </CardTitle>
                    <CardDescription>Select specific sections of the document to include in your quiz.</CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {chunks.map(chunk => (
                        <div
                          key={chunk.id}
                          className={`flex items-start p-4 border rounded-xl transition-all cursor-pointer hover:bg-slate-50 group ${selectedChunks.includes(chunk.id) ? 'border-primary bg-blue-50 ring-1 ring-primary' : 'border-slate-200'}`}
                          onClick={() => toggleChunkSelection(chunk.id)}
                        >
                          <Checkbox
                            id={`chunk-${chunk.id}`}
                            checked={selectedChunks.includes(chunk.id)}
                            onCheckedChange={() => toggleChunkSelection(chunk.id)}
                            className="mt-1 border-slate-300 data-[state=checked]:bg-primary"
                          />
                          <div className="ml-4 flex-1 min-w-0">
                            <label htmlFor={`chunk-${chunk.id}`} className="font-bold text-slate-700 cursor-pointer group-hover:text-primary transition-colors block">
                              Section {chunk.id}: {chunk.summary || 'General overview'}
                            </label>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                              Range: {chunk.start_position.toLocaleString()} - {chunk.stop_position.toLocaleString()}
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
                  <p className="text-slate-400 font-medium">Select a document first to view available sections.</p>
                </div>
              )}

              {/* Step 3: Quiz Creation Component */}
              {selectedChunks.length > 0 && (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <Card className="border-primary/20 shadow-md bg-white overflow-hidden ring-1 ring-primary/10">
                    <CardHeader className="bg-blue-50/50 border-b border-blue-100">
                      <CardTitle className="text-lg font-bold text-primary flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5" />
                        Step 3: Finalize Quiz
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-8">
                      <QuizCreation
                        chunkIds={selectedChunks}
                        onQuizCreated={() => {
                          setRefreshKey(prev => prev + 1);
                          setSelectedChunks([]);
                        }}
                      />
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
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
      </div>
    </AppLayout>
  );
}
