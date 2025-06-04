import { useState, useEffect } from 'react';
import { Head } from '@inertiajs/react';
import AuthLayout from '@/layouts/auth-layout';
import Questions from '@/components/questions/questions';
import { Button } from '@/components/ui/button';

interface ObjectiveQuestion {
  id: number;
  file_chunk_question_id: number;
  question: string;
  answer: string;
  options: string[];
}

interface TheoryQuestion {
  id: number;
  file_chunk_question_id: number;
  question: string;
  answer: string;
}

interface Chunk {
  id: number;
  start: number;
  stop: number;
  questions: ObjectiveQuestion[] | TheoryQuestion[];
  format: string;
}

interface QuizAttemptProps {
  linkId: string;
  passcode?: string;
}

export default function QuizAttempt({ linkId, passcode }: QuizAttemptProps) {
  const [chunkIndex, setChunkIndex] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [chunk, setChunk] = useState<Chunk | null>(null);
  const [chunkIds, setChunkIds] = useState<number[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [inputPasscode, setInputPasscode] = useState(passcode || '');

  const fetchChunkQuestions = async (index: number) => {
    setLoading(true);
    setMessage('');
    try {
      const response = await fetch(`/quiz/${linkId}/questions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
        credentials: 'include',
        body: JSON.stringify({
          chunk_index: index,
          passcode: inputPasscode,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        console.log('Fetched chunk:', data);
        setChunk(data.chunk);
        setChunkIds(data.chunk_ids);
        setTotalChunks(data.total_chunks);
        setChunkIndex(data.chunk_index);
      } else {
        setMessage(data.message || 'Failed to load questions.');
      }
    } catch (error) {
      setMessage('Error loading questions.');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchChunkQuestions(chunkIndex);
  }, []);

  const nextChunk = () => {
    if (chunkIndex + 1 < totalChunks) {
      fetchChunkQuestions(chunkIndex + 1);
    }
  };

  const prevChunk = () => {
    if (chunkIndex > 0) {
      fetchChunkQuestions(chunkIndex - 1);
    }
  };

  return (
    <AuthLayout title="Quiz Attempt" description="Attempt quiz questions chunk by chunk">
      <Head title="Quiz Attempt" />
      <div className="max-w-3xl mx-auto space-y-4">
        {message && <p className="text-red-600">{message}</p>}
        {chunk && (
          <>
            <h2 className="text-lg font-semibold">Chunk {chunkIndex + 1} of {totalChunks}</h2>
            {chunk.format === 'objective' ? (
              <Questions ObjectiveQuestions={chunk.questions as ObjectiveQuestion[]} chunkIndex={chunkIndex} totalChunks={totalChunks} fetchChunkQuestions={fetchChunkQuestions}/>
            ) : (
              <Questions TheoryQuestions={chunk.questions as TheoryQuestion[]} chunkIndex={chunkIndex} totalChunks={totalChunks} fetchChunkQuestions={fetchChunkQuestions}/>
            )}
            
          </>
        )}
      </div>
    </AuthLayout>
  );
}
