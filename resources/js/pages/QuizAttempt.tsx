import { useState, useEffect, useRef } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import Questions from '@/components/questions/questions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Lock, Clock, Timer } from 'lucide-react';
import { csrfHeaders } from '@/lib/csrf';

const LOW_TIME_SECONDS = 60;

type MixedQuestion = ObjectiveQuestion | TheoryQuestion;
const hasOptions = (q: MixedQuestion): q is ObjectiveQuestion => 'options' in q;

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
  summary?: string;
}

interface QuizAttemptProps {
  linkId: string;
  passcode?: string;
}

export default function QuizAttempt({ linkId, passcode }: QuizAttemptProps) {
  const [page, setPage] = useState(1);
  const [perPage] = useState(5); 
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
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  // const timerRef = useRef<NodeJS.Timeout | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

  // Helper to format time as MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const fetchPageQuestions = async (pageNum: number) => {
    setLoading(true);
    setMessage('');
    try {
      const response = await fetch(`/quiz/questions/${linkId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...csrfHeaders(),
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
        
        // Initialize timer if returned by backend
        if (data.quiz.time_left !== undefined && data.quiz.time_left !== null) {
            setTimeLeft(data.quiz.time_left);
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (response.status === 403) {
        if (data.message === 'Invalid passcode') {
            setPasscodeRequired(true);
            setMessage('This quiz requires a passcode to access.');
        } else if (data.time_up) {
            setMessage('Your time for this quiz has expired.');
            handleSubmitQuiz(true); // Force submit if time is up on reload
        } else {
            // Quiz Not Started or Expired
            setMessage(data.message);
            if (data.starts_at) setMessage(`${data.message}. Available from: ${new Date(data.starts_at).toLocaleString()}`);
            if (data.expired_at) setMessage(`${data.message}. Expired on: ${new Date(data.expired_at).toLocaleString()}`);
        }
      } else {
        setMessage(data.message || 'Failed to load questions.');
      }
    } catch {
      setMessage('Error loading questions.');
    }
    setLoading(false);
  };
useEffect(() => {
  fetchPageQuestions(page);
  return () => {
      if (timerRef.current) clearInterval(timerRef.current);
  };
}, []);

// Timer Effect
useEffect(() => {
  if (timeLeft === null || isSubmitted) return;

  if (timeLeft <= 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      handleSubmitQuiz(true);
      return;
  }

  timerRef.current = setInterval(() => {
      setTimeLeft((prev) => (prev !== null ? prev - 1 : null));
  }, 1000);

  return () => {
      if (timerRef.current) clearInterval(timerRef.current);
  };
}, [timeLeft, isSubmitted]);

const canSubmit = true;

const handleSubmitQuiz = async (force: boolean = false) => {
  if (isSubmitting || isSubmitted) return;

  setIsSubmitting(true);
  setSubmitMessage('');
  setWarningMessage('');
  try {
    const response = await fetch(`/quiz/submit/${linkId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...csrfHeaders(),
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
        if (timerRef.current) clearInterval(timerRef.current);
      }
    } else if (response.status === 409) {
        setIsSubmitted(true);
        setSubmitMessage(data.message || 'You have already submitted this quiz.');
      } else if (response.status === 404) {
        setSubmitMessage(data.message || 'Quiz not found.');
      } else {
        setSubmitMessage(data.message || 'Submission failed.');
      }
    } catch {
      setSubmitMessage('Error submitting quiz.');
    }
    setIsSubmitting(false);
  };

  const attemptedPercent = totalQuestions > 0 ? Math.round((attempted / totalQuestions) * 100) : 0;
  const pageProgressPercent = totalPages > 0 ? (page / totalPages) * 100 : 0;

  return (
    <AppLayout breadcrumbs={[{ title: 'Quiz Attempt', href: '#' }]}>
      <Head title="Quiz Attempt" />

      {/* Time's Up Overlay */}
      {timeLeft !== null && timeLeft <= 0 && !isSubmitted && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/95 p-6 text-center"
          role="alert"
        >
          <div className="max-w-sm space-y-4 rounded border bg-card p-8">
            <Timer className="mx-auto size-10 text-destructive" aria-hidden="true" />
            <h2 className="text-2xl font-bold">Time's up</h2>
            <p className="text-muted-foreground">Your answers are being submitted now.</p>
            <Loader2 className="mx-auto size-6 motion-safe:animate-spin" aria-hidden="true" />
          </div>
        </div>
      )}

      <div className="mx-auto max-w-4xl space-y-8 p-6 sm:p-8">
        {/* Quiz Header Info */}
        {quizData && (
          <div className="flex flex-col justify-between gap-6 border-b pb-6 md:flex-row md:items-end">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold">{quizData.title}</h1>
              {quizData.description && <p className="max-w-prose text-muted-foreground">{quizData.description}</p>}
            </div>

            <dl className="flex items-stretch gap-6">
              {timeLeft !== null && (
                <div
                  role="timer"
                  className={`border-l-2 pl-4 ${
                    timeLeft < LOW_TIME_SECONDS ? 'border-destructive text-destructive' : 'border-border'
                  }`}
                >
                  <dt className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Clock className="size-4" aria-hidden="true" /> Time left
                  </dt>
                  <dd className="text-2xl font-semibold tabular-nums">{formatTime(timeLeft)}</dd>
                  {timeLeft < LOW_TIME_SECONDS && <p className="text-sm font-medium">Under a minute</p>}
                </div>
              )}
              <div className="border-l-2 border-border pl-4">
                <dt className="text-sm text-muted-foreground">Answered</dt>
                <dd className="text-2xl font-semibold tabular-nums">{attemptedPercent}%</dd>
              </div>
            </dl>
          </div>
        )}

        {message && (
          <div className="flex items-start gap-3 rounded border border-destructive/50 bg-card p-4" role="alert">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
            <p>{message}</p>
          </div>
        )}

        {submitMessage && (
          <div className="margin-rule flex flex-col items-start gap-4 rounded border bg-card py-6 pr-6 pl-8" role="status">
            <CheckCircle2 className="size-8 text-success" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-xl font-semibold">Quiz submitted</h2>
              <p className="text-muted-foreground">{submitMessage}</p>
            </div>
            <Button asChild>
              <Link href="/quiz/attempts">View results history</Link>
            </Button>
          </div>
        )}

        {/* Passcode Input Form */}
        {passcodeRequired && !chunk && !isSubmitted && (
          <form
            className="mx-auto max-w-md space-y-5 rounded border bg-card p-8"
            onSubmit={(e) => {
              e.preventDefault();
              fetchPageQuestions(page);
            }}
          >
            <Lock className="size-8 text-muted-foreground" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-2xl font-bold">This quiz needs a passcode</h2>
              <p className="text-muted-foreground">Your instructor should have given you one.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="quiz-passcode">Passcode</Label>
              <Input
                id="quiz-passcode"
                type="password"
                autoComplete="off"
                value={inputPasscode}
                onChange={(e) => setInputPasscode(e.target.value)}
                className="h-11"
              />
            </div>
            <Button type="submit" size="lg" disabled={loading} className="w-full">
              {loading ? <Loader2 className="motion-safe:animate-spin" aria-hidden="true" /> : null}
              {loading ? 'Checking' : 'Start quiz'}
            </Button>
          </form>
        )}

        {chunk && !isSubmitted && (
          <div className="space-y-10">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold tracking-wider text-muted-foreground uppercase tabular-nums">
                  Section {page} of {totalPages}
                </h2>
                {chunk.summary && <p className="max-w-prose text-sm">{chunk.summary}</p>}
              </div>
              <div
                className="h-2 w-48 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label="Quiz section progress"
                aria-valuenow={page}
                aria-valuemin={1}
                aria-valuemax={totalPages}
              >
                <div className="h-full bg-primary" style={{ width: `${pageProgressPercent}%` }} />
              </div>
            </div>

            <Questions
              ObjectiveQuestions={chunk.format === 'theory' ? [] : (chunk.format === 'objective' ? (chunk.questions as ObjectiveQuestion[]) : (chunk.questions as MixedQuestion[]).filter(hasOptions))}
              TheoryQuestions={chunk.format === 'objective' ? [] : (chunk.format === 'theory' ? (chunk.questions as TheoryQuestion[]) : (chunk.questions as MixedQuestion[]).filter((q): q is TheoryQuestion => !hasOptions(q)))}
              quizData={quizData}
              onDraftSaving={() => setIsDraftSaving(true)}
              onDraftSaved={() => setIsDraftSaving(false)}
            />

            {/* Submit Quiz Section */}
            <div className="border-t pt-8">
              {showForceSubmitPrompt && (
                <div className="margin-rule space-y-4 rounded border bg-card py-6 pr-6 pl-8" role="alertdialog" aria-labelledby="unfinished-heading">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="mt-1 size-5 shrink-0 text-warning" aria-hidden="true" />
                    <div className="space-y-1">
                      <h3 id="unfinished-heading" className="text-xl font-semibold">You haven't answered everything</h3>
                      <p className="max-w-prose text-muted-foreground">
                        {warningMessage} Unanswered questions will be marked incorrect.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {/* Safe path is the primary action; the irreversible one is demoted. */}
                    <Button
                      size="lg"
                      onClick={() => {
                        setShowForceSubmitPrompt(false);
                        setWarningMessage('');
                      }}
                    >
                      Keep working
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      onClick={() => handleSubmitQuiz(true)}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? 'Submitting' : 'Submit anyway'}
                    </Button>
                  </div>
                </div>
              )}

              {!showForceSubmitPrompt && (
                <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex gap-3">
                    <Button
                      size="lg"
                      variant="outline"
                      disabled={!hasPrevPage || loading}
                      onClick={() => fetchPageQuestions(page - 1)}
                      className="flex-1 sm:flex-none"
                    >
                      <ChevronLeft aria-hidden="true" /> Previous
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      disabled={!hasNextPage || loading}
                      onClick={() => fetchPageQuestions(page + 1)}
                      className="flex-1 sm:flex-none"
                    >
                      Next <ChevronRight aria-hidden="true" />
                    </Button>
                  </div>

                  <Button
                    size="lg"
                    onClick={() => handleSubmitQuiz(false)}
                    disabled={!canSubmit || isSubmitting || isDraftSaving || isSubmitted}
                    className="sm:min-w-48"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="motion-safe:animate-spin" aria-hidden="true" /> Submitting
                      </>
                    ) : isDraftSaving ? 'Saving answers' : 'Submit quiz'}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
