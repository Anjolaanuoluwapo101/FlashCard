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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');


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

  // can submit only if all questions are attempted and not already submitted
  // const canSubmit =
  //   attempted === totalQuestions &&
  //   totalQuestions > 0 &&
  //   !isSubmitted &&
  //   !loading;

  const canSubmit = true;

  // Submit quiz handler
  const handleSubmitQuiz = async () => {
    setIsSubmitting(true);
    setSubmitMessage('');
    try {
      const response = await fetch(`/quiz/submit/${linkId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
        credentials: 'include',
      });
      const data = await response.json();
      if (response.ok) {
        setIsSubmitted(true);
        setSubmitMessage(data.message || 'Quiz submitted successfully!');
      } else {
        setSubmitMessage(data.message || 'Submission failed.');
      }
    } catch (error) {
      setSubmitMessage('Error submitting quiz.');
    }
    setIsSubmitting(false);
  };

  return (
    <AuthLayout title="Quiz Attempt" description="Attempt quiz questions one by one">
      <Head title="Quiz Attempt" />
      <div className="max-w-3xl mx-auto space-y-4">
        {message && <p className="text-red-600">{message}</p>}
        {submitMessage && <p className="text-green-600">{submitMessage}</p>}
        {chunk && (
          <>
            <h2 className="text-lg font-semibold">Page {page} of {totalPages}</h2>
            {chunk.format === 'objective' ? (
              <Questions ObjectiveQuestions={chunk.questions as ObjectiveQuestion[]} page={page} totalQuestions={totalQuestions} hasNextPage={hasNextPage} hasPrevPage={hasPrevPage} fetchPageQuestions={fetchPageQuestions} quizData={quizData} loading={loading} />
            ) : (
              <Questions TheoryQuestions={chunk.questions as TheoryQuestion[]} page={page} totalQuestions={totalQuestions} hasNextPage={hasNextPage} hasPrevPage={hasPrevPage} fetchPageQuestions={fetchPageQuestions} quizData={quizData} loading={loading} />
            )}
            {/* Submit Quiz Button */}
            <div className="mt-6 flex justify-end">
              <Button
                onClick={handleSubmitQuiz}
                disabled={!canSubmit || isSubmitting}
                className="bg-green-600 hover:bg-green-700 text-white font-bold px-6 py-2 rounded disabled:opacity-50"
              >
                {isSubmitting ? 'Submitting...' : isSubmitted ? 'Submitted' : 'Submit Quiz'}
              </Button>
            </div>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
