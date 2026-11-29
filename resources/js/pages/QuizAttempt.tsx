import { useState, useEffect, useRef } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import Questions from '@/components/questions/questions';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Lock, Clock, Timer } from 'lucide-react';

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
    } catch (error) {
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
    } catch (error) {
      setSubmitMessage('Error submitting quiz.');
    }
    setIsSubmitting(false);
  };

  return (
    <AppLayout breadcrumbs={[{ title: 'Quiz Attempt', href: '#' }]}>
      <Head title="Quiz Attempt" />
      
      {/* Time's Up Overlay */}
      {timeLeft !== null && timeLeft <= 0 && !isSubmitted && (
        <div className="fixed inset-0 z-[100] bg-white/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-300">
            <div className="bg-red-50 p-10 rounded-[3rem] border-2 border-red-100 shadow-2xl max-w-sm space-y-6">
                <div className="mx-auto w-20 h-20 bg-red-100 rounded-full flex items-center justify-center animate-bounce">
                    <Timer className="text-red-600 w-10 h-10" />
                </div>
                <div className="space-y-2">
                    <h2 className="text-3xl font-black text-slate-800 tracking-tight">Time's Up!</h2>
                    <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Your attempt is being automatically submitted</p>
                </div>
                <Loader2 className="w-8 h-8 text-red-500 animate-spin mx-auto" />
            </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto p-8 space-y-8 animate-in fade-in duration-500">
        
        {/* Quiz Header Info */}
        {quizData && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200 pb-8">
                <div className="space-y-1">
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">{quizData.title}</h1>
                    <p className="text-sm text-slate-500 font-medium">{quizData.description}</p>
                </div>
                
                <div className="flex items-center gap-4">
                    {/* Floating Timer */}
                    {timeLeft !== null && (
                        <div className={`px-5 py-3 rounded-2xl border-2 flex items-center gap-3 shadow-xl transition-all duration-300 ${
                            timeLeft < 60 ? 'bg-red-50 border-red-200 text-red-600 animate-pulse' : 
                            timeLeft < 300 ? 'bg-amber-50 border-amber-200 text-amber-600' : 
                            'bg-white border-slate-100 text-slate-700'
                        }`}>
                            <Clock className="w-5 h-5" />
                            <div className="flex flex-col">
                                <span className="text-[8px] font-black uppercase tracking-widest leading-none mb-1">Time Left</span>
                                <span className="text-xl font-black leading-none tabular-nums font-mono">{formatTime(timeLeft)}</span>
                            </div>
                        </div>
                    )}

                    <div className="bg-white border-2 border-slate-100 px-5 py-3 rounded-2xl shadow-lg text-center min-w-[120px]">
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Attempted</p>
                        <p className="text-xl font-black text-primary leading-none">{Math.round((attempted / totalQuestions) * 100) || 0}%</p>
                    </div>
                </div>
            </div>
        )}

        {message && (
            <div className="bg-red-50 border-2 border-red-100 p-6 rounded-[2rem] flex items-center gap-4 text-red-600 font-bold text-sm">
                <AlertCircle className="w-6 h-6 flex-shrink-0" />
                <span>{message}</span>
            </div>
        )}
        
        {submitMessage && (
            <div className="bg-lime-50 border-2 border-lime-100 p-8 rounded-[2rem] flex flex-col items-center gap-4 text-lime-700 text-center animate-in zoom-in duration-500">
                <div className="w-16 h-16 bg-lime-100 rounded-full flex items-center justify-center mb-2">
                    <CheckCircle2 className="w-10 h-10" />
                </div>
                <div className="space-y-1">
                    <h2 className="text-2xl font-black tracking-tight">Submission Successful</h2>
                    <p className="text-sm font-bold uppercase tracking-widest text-lime-600 opacity-80">{submitMessage}</p>
                </div>
                <div className="pt-4">
                    <Button variant="outline" className="border-lime-200 bg-white text-lime-700 font-black uppercase tracking-widest text-[10px] h-10 px-8 rounded-xl" asChild>
                        <Link href="/quiz/attempts" >View Results History</Link>
                    </Button>
                </div>
            </div>
        )}

        {/* Passcode Input Form */}
        {passcodeRequired && !chunk && !isSubmitted && (
          <Card className="border-slate-200 shadow-2xl rounded-[2.5rem] overflow-hidden bg-white ring-1 ring-slate-100">
            <CardContent className="p-12 space-y-8 text-center">
                <div className="mx-auto w-20 h-20 bg-blue-50 rounded-[2rem] flex items-center justify-center mb-4 rotate-3 shadow-lg shadow-blue-100">
                    <Lock className="text-primary w-10 h-10" />
                </div>
                <div className="space-y-2">
                    <h2 className="text-3xl font-black text-slate-800 tracking-tight">Access Restricted</h2>
                    <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Please enter the passcode provided by your instructor.</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-4 mx-auto">
                    <input
                        type="password"
                        value={inputPasscode}
                        onChange={(e) => setInputPasscode(e.target.value)}
                        placeholder="••••••••"
                        className="flex-1 px-6 py-4 border-2 border-slate-100 rounded-2xl focus:outline-none focus:ring-8 focus:ring-blue-50 focus:border-primary font-black tracking-[0.3em] text-center text-xl shadow-inner bg-slate-50/50"
                        onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            fetchPageQuestions(page);
                        }
                        }}
                    />
                    <Button
                        onClick={() => fetchPageQuestions(page)}
                        disabled={loading}
                        className="bg-primary hover:bg-primary/90 text-white px-10 py-4 rounded-2xl font-black uppercase tracking-widest text-xs h-auto shadow-xl shadow-blue-200 transition-all active:scale-95"
                    >
                        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Start Quiz'}
                    </Button>
                </div>
            </CardContent>
          </Card>
        )}

        {chunk && !isSubmitted && (
          <div className="space-y-10">
            <div className="flex items-center justify-between px-2">
                <div className="flex flex-col gap-1">
                    <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Section Progress: Page {page} of {totalPages}</h2>
                    {chunk.summary && <p className="text-xs font-bold text-slate-600 leading-relaxed">{chunk.summary}</p>}
                </div>
                <div className="h-2 w-48 bg-slate-100 rounded-full overflow-hidden shadow-inner border border-slate-50">
                    <div className="bg-primary h-full rounded-full transition-all duration-700 ease-out" style={{ width: `${(page / totalPages) * 100}%` }}></div>
                </div>
            </div>

            <Questions 
                ObjectiveQuestions={chunk.format === 'theory' ? [] : (chunk.format === 'objective' ? (chunk.questions as ObjectiveQuestion[]) : (chunk.questions as any[]).filter(q => 'options' in q))}
                TheoryQuestions={chunk.format === 'objective' ? [] : (chunk.format === 'theory' ? (chunk.questions as TheoryQuestion[]) : (chunk.questions as any[]).filter(q => !('options' in q)))}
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

            {/* Submit Quiz Section */}
            <div className="pt-10 border-t-2 border-slate-100">
              {showForceSubmitPrompt && (
                <div className="bg-amber-50 border-2 border-amber-200 p-8 rounded-[2rem] mb-8 animate-in slide-in-from-top-6 shadow-xl shadow-amber-100/50">
                  <div className="flex items-start gap-6">
                    <div className="p-3 bg-amber-200 rounded-2xl shadow-md">
                        <AlertCircle className="h-8 w-8 text-amber-700" />
                    </div>
                    <div className="flex-1 space-y-6">
                      <div className="space-y-1">
                        <h3 className="text-xl font-black text-amber-900 tracking-tight">Unfinished Attempt</h3>
                        <p className="text-amber-800 font-medium leading-relaxed">
                            {warningMessage} Any unanswered questions will be marked as incorrect. Are you sure you want to finish now?
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-4">
                        <Button
                          variant="outline"
                          onClick={() => {
                            setShowForceSubmitPrompt(false);
                            setWarningMessage('');
                          }}
                          className="bg-white text-slate-600 font-bold border-2 border-amber-200 h-12 px-8 rounded-xl hover:bg-amber-100 transition-colors"
                        >
                          Keep Working
                        </Button>
                        <Button
                          onClick={() => handleSubmitQuiz(true)}
                          disabled={isSubmitting}
                          className="bg-amber-600 hover:bg-amber-700 text-white font-black uppercase tracking-widest text-[10px] h-12 px-8 rounded-xl shadow-lg shadow-amber-200 transition-all active:scale-95"
                        >
                          {isSubmitting ? 'Submitting...' : 'Yes, Submit Anyway'}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!showForceSubmitPrompt && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-8">
                    <div className="flex items-center gap-4 w-full sm:w-auto">
                         <Button 
                            variant="outline" 
                            disabled={!hasPrevPage || loading}
                            onClick={() => fetchPageQuestions(page - 1)}
                            className="flex-1 sm:flex-none h-14 px-8 rounded-2xl border-2 border-slate-200 font-black uppercase tracking-widest text-[10px] text-slate-500 hover:bg-slate-50 transition-all active:scale-95"
                        >
                            <ChevronLeft className="w-4 h-4 mr-2" /> Previous
                        </Button>
                        <Button 
                            variant="outline" 
                            disabled={!hasNextPage || loading}
                            onClick={() => fetchPageQuestions(page + 1)}
                            className="flex-1 sm:flex-none h-14 px-8 rounded-2xl border-2 border-slate-200 font-black uppercase tracking-widest text-[10px] text-slate-500 hover:bg-slate-50 transition-all active:scale-95"
                        >
                            Next <ChevronRight className="w-4 h-4 ml-2" />
                        </Button>
                    </div>

                    <Button
                        onClick={() => handleSubmitQuiz(false)}
                        disabled={!canSubmit || isSubmitting || isDraftSaving || isSubmitted}
                        className="w-full sm:w-auto h-14 px-12 rounded-2xl bg-lime-600 hover:bg-lime-700 text-white font-black uppercase tracking-widest text-[10px] shadow-2xl shadow-lime-200 disabled:opacity-50 transition-all active:scale-95"
                    >
                        {isSubmitting ? (
                            <span className="flex items-center gap-3">
                                <Loader2 className="w-5 h-5 animate-spin" /> Submitting...
                            </span>
                        ) : isDraftSaving ? 'Autosaving...' : 'Finalize & Submit Quiz'}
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
