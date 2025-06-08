import React, { useEffect, useRef, useState } from 'react';

interface ProgressUpdate {
  processed: number;
  total: number;
  chunk_id_just_processed: number;
  status: string;
}

interface QuizGenerationProgressProps {
  linkId: string;
  onComplete?: () => void;
}

const QuizGenerationProgress: React.FC<QuizGenerationProgressProps> = ({ linkId, onComplete }) => {
  const [progress, setProgress] = useState<ProgressUpdate[]>([]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    let isMounted = true;
    setProgress([]);
    setDone(false);
    setError(null);

    // Use fetch with ReadableStream for long-polling/streaming
    const fetchProgress = async () => {
      try {
        const response = await fetch(`/quiz/${linkId}/generate-all-questions`, {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          },
          credentials: 'include',
        });
        if (!response.body) {
          setError('No response body');
          return;
        }
        const reader = response.body.getReader();
        let buffer = '';
        while (isMounted) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += new TextDecoder().decode(value);
          // Split on JSON objects (may be multiple per chunk)
          const parts = buffer.split(/(?<=\})\s*(?=\{)/g);
          for (let i = 0; i < parts.length - 1; i++) {
            try {
              const json = JSON.parse(parts[i]);
              if (json.progress) {
                setProgress((prev) => json.progress);
              }
              if (json.message) {
                setDone(true);
                if (onComplete) onComplete();
              }
            } catch (e) {
              // Ignore parse errors for incomplete chunks
            }
          }
          buffer = parts[parts.length - 1];
        }
      } catch (err: any) {
        setError('Error: ' + (err?.message || 'Unknown error'));
      }
    };
    fetchProgress();
    return () => {
      isMounted = false;
      if (eventSourceRef.current) eventSourceRef.current.close();
    };
  }, [linkId, onComplete]);

  return (
    <div className="p-4 border rounded-md max-w-xl mx-auto mt-8">
      <h2 className="text-lg font-semibold mb-2">Quiz Generation Progress</h2>
      {progress.length > 0 && (
        <ul className="mb-2">
          {progress.map((update, idx) => (
            <li key={update.chunk_id_just_processed} className="text-sm">
              Chunk {idx + 1} of {update.total}: <span className="text-green-600">{update.status}</span>
            </li>
          ))}
        </ul>
      )}
      {done && <div className="text-green-700 font-bold">All questions generated successfully!</div>}
      {error && <div className="text-red-600">{error}</div>}
      {!done && !error && (
        <div className="text-blue-600">Generating questions... Please wait.</div>
      )}
    </div>
  );
};

export default QuizGenerationProgress;
