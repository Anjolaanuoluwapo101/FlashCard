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
  const [page, setPage] = useState(1);
  const [perPage] = useState(5); // default 1 question per page
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPrevPage, setHasPrevPage] = useState(false);
  const [totalPages, setTotalPages] = useState(0);
  const [chunk, setChunk] = useState<Chunk | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [inputPasscode, setInputPasscode] = useState(passcode || '');
  const [attempted, setAttempted] = useState(0);
  //quizData stores all the data related to the quiz attempt, such as user progress, scores, etc.
  // Expected format 
  // id	3
  // title	"Test Quiz"
  // description	"A quiz created by Admin"
  // link_id	"e728b32b-375b-4f93-b7cc-fc43bd845e35"
  // question_format	"theory"
  // time_limit	10000
  // start_time	"2025-06-04 08:22:48"
  // end_time	"2025-06-11 07:02:48"
  const [quizData, setQuizData] = useState<{
    id: number;
    title: string;
    description: string;
    link_id: string;
    question_format: string;
    time_limit: number;
    start_time: string;
    end_time: string;
  } | false>(false);

  const fetchPageQuestions = async (pageNum: number) => {
    setLoading(true);
    setMessage('');
    try {
      const response = await fetch(`/quiz/questions/${linkId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
        credentials: 'include',
        body: JSON.stringify({
          page: pageNum,
          per_page: perPage,
          passcode: inputPasscode,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        setChunk(data.chunk);
        setTotalQuestions(data.total_questions);
        setHasNextPage(data.has_next_page);
        setHasPrevPage(data.has_prev_page);
        setPage(data.page);
        setTotalPages(data.total_pages);
        setAttempted(data.progress.attempted_questions || 0);
        setQuizData(data.quiz);
      } else {
        setMessage(data.message || 'Failed to load questions.');
      }
    } catch (error) {
      setMessage('Error loading questions.');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPageQuestions(page);
    // eslint-disable-next-line
  }, []);

  const nextPage = () => {
    if (hasNextPage) {
      fetchPageQuestions(page + 1);
    }
  };

  const prevPage = () => {
    if (hasPrevPage) {
      fetchPageQuestions(page - 1);
    }
  };

  return (
    <AuthLayout title="Quiz Attempt" description="Attempt quiz questions one by one">
      <Head title="Quiz Attempt" />
      <div className="max-w-3xl mx-auto space-y-4">
        {message && <p className="text-red-600">{message}</p>}
        {chunk && (
          <>
            <h2 className="text-lg font-semibold">Page {page} of {totalPages}</h2>
            {chunk.format === 'objective' ? (
              <Questions ObjectiveQuestions={chunk.questions as ObjectiveQuestion[]} page={page} totalQuestions={totalQuestions} hasNextPage={hasNextPage} hasPrevPage={hasPrevPage} fetchPageQuestions={fetchPageQuestions} quizData={quizData} loading={loading} />
            ) : (
              <Questions TheoryQuestions={chunk.questions as TheoryQuestion[]} page={page} totalQuestions={totalQuestions} hasNextPage={hasNextPage} hasPrevPage={hasPrevPage} fetchPageQuestions={fetchPageQuestions} quizData={quizData} loading={loading} />
            )}
          </>
        )}
      </div>
    </AuthLayout>
  );
}
