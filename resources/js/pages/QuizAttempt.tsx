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
  const [showForceSubmitPrompt, setShowForceSubmitPrompt] = useState(false);
  const [warningMessage, setWarningMessage] = useState('');
  const [passcodeRequired, setPasscodeRequired] = useState(false);
  const [isDraftSaving, setIsDraftSaving] = useState(false);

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
        setPasscodeRequired(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (response.status === 403 && data.message === 'Invalid passcode') {
        setPasscodeRequired(true);
        setMessage('This quiz requires a passcode to access.');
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
  // attempted === totalQuestions &&
  // totalQuestions > 0 &&
  // !isSubmitted &&
  // !loading;

  const canSubmit = true;

  // Submit quiz handler
  const handleSubmitQuiz = async (force: boolean = false) => {
    setIsSubmitting(true);
    setSubmitMessage('');
    setWarningMessage('');
    try {
      const response = await fetch(`/quiz/submit/${linkId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
        credentials: 'include',
        body: JSON.stringify({ force }),
      });

      const data = await response.json();

      if (response.ok) {
        if (data.confirm_required) {
          setWarningMessage(data.message);
          setShowForceSubmitPrompt(true);
        } else {
          setIsSubmitted(true);
          setShowForceSubmitPrompt(false);
          setSubmitMessage(data.message || 'Quiz submitted successfully!');
        }
      } else if (response.status === 409) {
        setIsSubmitted(true);
        setSubmitMessage(data.message || 'You have already submitted this quiz.');
      } else if (response.status === 404) {
        setSubmitMessage(data.message || 'Quiz not found.');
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

      {/* Passcode Input Form */}
        {passcodeRequired && !chunk && (
          <div className="mt-4 p-4 border rounded bg-gray-50">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Enter Passcode
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={inputPasscode}
                onChange={(e) => setInputPasscode(e.target.value)}
                placeholder="Enter quiz passcode"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    fetchPageQuestions(page);
                  }
                }}
              />
              <Button
                onClick={() => fetchPageQuestions(page)}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded"
              >
                {loading ? 'LOADING...' : 'START QUIZ'}
              </Button>
            </div>
          </div>
        )}

        {chunk && (
          <>
            <h2 className="text-lg font-semibold">Page {page} of {totalPages}</h2>
            {chunk.format === 'objective' ? (
              <Questions 
                ObjectiveQuestions={chunk.questions as ObjectiveQuestion[]} 
                page={page} 
                totalQuestions={totalQuestions} 
                hasNextPage={hasNextPage} 
                hasPrevPage={hasPrevPage} 
                fetchPageQuestions={fetchPageQuestions} 
                quizData={quizData} 
                loading={loading} 
                onDraftSaving={() => setIsDraftSaving(true)}
                onDraftSaved={() => setIsDraftSaving(false)}
              />
            ) : chunk.format === 'theory' ? (
              <Questions 
                TheoryQuestions={chunk.questions as TheoryQuestion[]} 
                page={page} 
                totalQuestions={totalQuestions} 
                hasNextPage={hasNextPage} 
                hasPrevPage={hasPrevPage} 
                fetchPageQuestions={fetchPageQuestions} 
                quizData={quizData} 
                loading={loading} 
                onDraftSaving={() => setIsDraftSaving(true)}
                onDraftSaved={() => setIsDraftSaving(false)}
              />
            ) : (
              <Questions 
                ObjectiveQuestions={(chunk.questions as any[]).filter(q => 'options' in q) as ObjectiveQuestion[]} 
                TheoryQuestions={(chunk.questions as any[]).filter(q => !('options' in q)) as TheoryQuestion[]} 
                page={page} 
                totalQuestions={totalQuestions} 
                hasNextPage={hasNextPage} 
                hasPrevPage={hasPrevPage} 
                fetchPageQuestions={fetchPageQuestions} 
                quizData={quizData} 
                loading={loading} 
                onDraftSaving={() => setIsDraftSaving(true)}
                onDraftSaved={() => setIsDraftSaving(false)}
              />
            )}
            {/* Submit Quiz Button */}
            <div className="mt-6 flex flex-col items-end gap-3">
              {showForceSubmitPrompt && (
                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 w-full mb-2">
                  <div className="flex">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <p className="text-sm text-yellow-700">
                        {warningMessage}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-3 justify-end">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowForceSubmitPrompt(false);
                        setWarningMessage('');
                      }}
                      className="text-gray-700"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={() => handleSubmitQuiz(true)}
                      disabled={isSubmitting}
                      className="bg-yellow-600 hover:bg-yellow-700 text-white"
                    >
                      {isSubmitting ? 'Submitting...' : 'Force Submit Anyway'}
                    </Button>
                  </div>
                </div>
              )}

              {!showForceSubmitPrompt && (
                <Button
                  onClick={() => handleSubmitQuiz(false)}
                  disabled={!canSubmit || isSubmitting || isDraftSaving}
                  className="bg-green-600 hover:bg-green-700 text-white font-bold px-6 py-2 rounded disabled:opacity-50"
                >
                  {isSubmitting ? 'Submitting...' : isDraftSaving ? 'Saving Draft...' : isSubmitted ? 'Submitted' : 'Submit Quiz'}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
