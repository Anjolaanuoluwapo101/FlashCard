import { useState, useEffect } from 'react';
import { Head } from '@inertiajs/react';
import AuthLayout from '@/layouts/auth-layout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import QuizCreation from '@/components/quiz/quizcreation';
import QuizAttempt from '@/pages/QuizAttempt';
import QuizzesList from '@/components/quiz/quizzeslist';
import axios from 'axios';

interface File {
  id: number;
  file_type: string;
  file_hash: string;
  original_name: string;
  fileChunkQuestions: Chunk[];
}

interface Chunk {
  id: number;
  start_position: number;
  stop_position: number;
  format: string;
}

export default function FileListAndChunkGeneration() {
  const [files, setFiles] = useState<File[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [selectedChunks, setSelectedChunks] = useState<number[]>([]);
  // const [format, setFormat] = useState<'objective' | 'theory' | 'mixed'>('objective');
  const [loadingChunks, setLoadingChunks] = useState(false);
  const [message, setMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    fetch('/file/list', {
      headers: { 'Accept': 'application/json' },
      credentials: 'include',
    })
      .then(res => res.json())
      .then(data => {
        // Flatten all file types into a single array with type info
        const allFiles: File[] = [];
        const addFiles = (arr: any[], type: string) => {
          arr.forEach(f => allFiles.push({
            ...f,
            file_type: `App\\Models\\${type}`,
            original_name: f.original_name || '',
            fileChunkQuestions: f.file_chunk_questions || f.fileChunkQuestions || [],
          }));
        };
        addFiles(data.pdfs || [], 'PDF');
        addFiles(data.ppts || [], 'PPT');
        addFiles(data.pptxs || [], 'PPTX');
        addFiles(data.docs || [], 'DOC');
        addFiles(data.docxs || [], 'DOCX');
        setFiles(allFiles);
      })
      .catch(() => setMessage('Failed to load files.'));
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
        // format,
      }),
    })
      .then(res => res.json())
      .then(data => {
        setChunks(data.chunks || []);
        setSelectedChunks([]);
        setLoadingChunks(false);
        setMessage('Chunks generated successfully.');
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

  return (
    <AuthLayout title="Files and Chunk Generation" description="List files and generate chunks for quiz creation">
      <Head title="Files and Chunk Generation" />
      <div>
        <h2 className="text-lg font-semibold mb-2">Uploaded Files</h2>
        {files.length === 0 && <p>No files uploaded yet.</p>}
        <ul>
          {files.map(file => (
            <li key={file.file_hash} className={`cursor-pointer p-2 border rounded mb-1 ${selectedFile?.file_hash === file.file_hash ? 'bg-blue-100' : ''}`}
              onClick={() => {
                if (selectedFile?.file_hash === file.file_hash) {
                  setSelectedFile(null);
                  setChunks([]);
                  setSelectedChunks([]);
                } else {
                  setSelectedFile(file);
                  setChunks(file.fileChunkQuestions || []);
                  setSelectedChunks([]);
                }
              }}>
              {file.file_type} {file.original_name && `- ${file.original_name}`}
            </li>
          ))}
        </ul>
      </div>

      {/* Generate Chunks for a selected file */}
      {selectedFile && (
        <div className="mt-4">
          <h3 className="text-md font-semibold mb-2">Generate Chunks for Selected File</h3>
          {/* <div className="mb-2">
            <Label htmlFor="format">Question Format</Label>
            <br></br>
            <select id="format" value={format} onChange={e => setFormat(e.target.value as any)} className="border rounded px-2 py-1">
              <option value="objective">Objective</option>
              <option value="theory">Theory</option>
              <option value="mixed">Mixed</option>
            </select>
          </div> */}
          <Button onClick={generateChunks} disabled={loadingChunks}>
            {loadingChunks ? 'Generating...' : 'Generate Chunks'}
          </Button>
          {message && <p className="mt-2 text-green-600">{message}</p>}
        </div>
      )}

      {/* Select Chunks required to generate quiz */}
      {chunks.length > 0 && (
        <div className="mt-6 bg-white p-4 rounded-lg border shadow-sm">
          <h3 className="text-md font-semibold mb-3 flex items-center">
            <span className="bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs mr-2">2</span>
            Select Chunks for Quiz
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {chunks.map(chunk => (
              <div key={chunk.id} 
                className={`flex items-start p-3 border rounded-md transition-colors cursor-pointer hover:bg-gray-50 ${selectedChunks.includes(chunk.id) ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}
                onClick={() => toggleChunkSelection(chunk.id)}
              >
                <Checkbox
                  id={`chunk-${chunk.id}`}
                  checked={selectedChunks.includes(chunk.id)}
                  onCheckedChange={() => {
                    toggleChunkSelection(chunk.id);
                  }}
                  className="mt-1"
                />
                <div className="ml-3">
                  <label htmlFor={`chunk-${chunk.id}`} className="font-medium text-sm cursor-pointer">
                    Chunk {chunk.id}
                  </label>
                  <p className="text-xs text-gray-500 mt-1">
                    Positions: {chunk.start_position.toLocaleString()} - {chunk.stop_position.toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {selectedChunks.length > 0 && (
             <p className="mt-3 text-sm text-blue-600 font-medium">
               {selectedChunks.length} chunk(s) selected
             </p>
          )}
        </div>
      )}

      {/* Check for available quiz */}


      {/* QuizCreation component integration */}
      {selectedChunks.length > 0 && (
        <div className="mt-8 border-t pt-8">
          <h3 className="text-md font-semibold mb-4 flex items-center">
            <span className="bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs mr-2">3</span>
            Quiz Details
          </h3>
          <QuizCreation 
            chunkIds={selectedChunks} 
            onQuizCreated={() => { 
              setRefreshKey(prev => prev + 1);
              setSelectedChunks([]);
            }} 
          />
        </div>
      )}

      {/* Shows the Quizzes that have been created... */}
      <div className="mt-12 border-t pt-8">
        <QuizzesList key={refreshKey} />
      </div>
    </AuthLayout>
  );
}
