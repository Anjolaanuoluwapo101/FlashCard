import React, { useEffect, useState } from 'react';
import { router, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Play, Settings, Eye, Trash2, Calendar, Clock, Loader2, Lock, History as HistoryIcon, AlertCircle } from 'lucide-react';
import { csrfHeaders } from '@/lib/csrf';

interface quiz {
  id: number;
  title: string;
  description?: string;
  link_id: string;
  created_at: string;
  time_limit?: number;
  start_time?: string;
  end_time?: string;
  question_format?: string;
  availability_status: 'active' | 'scheduled' | 'expired';
  requires_passcode: boolean;
  is_attempted: boolean;
  attempt_id?: number;
  has_draft: boolean;
}

interface ProgressUpdate {
  processed: number;
  total: number;
  chunk_id_just_processed: number;
  status: string;
}

export default function QuizzesList() {
  const [quizzes, setQuizzes] = useState<quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [progressMap, setProgressMap] = useState<{ [key: string]: ProgressUpdate[] }>({});
  const [doneMap, setDoneMap] = useState<{ [key: string]: boolean }>({});
  const [errorMap, setErrorMap] = useState<{ [key: string]: string | null }>({});
  const [generatingQuizLinkId, setGeneratingQuizLinkId] = useState<string | null>(null);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState<quiz | null>(null);

  useEffect(() => {
    const fetchQuizzes = async () => {
      try {
        const response = await fetch(route('quiz.getAll'), {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            ...csrfHeaders(),
          },
          credentials: 'include',
        });
        if (!response.ok) {
          throw new Error('Failed to fetch quizzes');
        }
        const data = await response.json();
        setQuizzes(data.quizzes);
      } catch (error) {
        console.error('Error fetching quizzes:', error);
        setError('Failed to load quizzes. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchQuizzes();
  }, []);

  const handleGenerate = (quiz: quiz) => {
    if (!confirm('Are you sure you want to generate questions for this quiz?')) return;
    setGeneratingQuizLinkId(quiz.link_id);
    setProgressMap((prev) => ({ ...prev, [quiz.link_id]: [] }));
    setDoneMap((prev) => ({ ...prev, [quiz.link_id]: false }));
    setErrorMap((prev) => ({ ...prev, [quiz.link_id]: null }));

    (async () => {
      try {
        const response = await fetch(`/quiz/generate/questions/${quiz.link_id}`, {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            ...csrfHeaders(),
          },
          credentials: 'include',
        });
        if (!response.body) {
          setErrorMap((prev) => ({ ...prev, [quiz.link_id]: 'No response body' }));
          setGeneratingQuizLinkId(null);
          return;
        }

        const reader = response.body.getReader();
        let buffer = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += new TextDecoder().decode(value);
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const json = JSON.parse(line);
              if (json.progress) {
                setProgressMap((prev) => ({ ...prev, [quiz.link_id]: json.progress }));
                const last = json.progress[json.progress.length - 1];
                if (last && last.processed === last.total) {
                  setDoneMap((prev) => ({ ...prev, [quiz.link_id]: true }));
                  setGeneratingQuizLinkId(null);
                }
              }
              if (json.message) {
                setDoneMap((prev) => ({ ...prev, [quiz.link_id]: true }));
                setGeneratingQuizLinkId(null);
              }
            } catch (parseError) {
              // A partial or non-JSON line in the stream is expected; skip it.
              console.debug('Skipped unparsable stream line', parseError);
            }
          }
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Unknown error';
        setErrorMap((prev) => ({ ...prev, [quiz.link_id]: 'Error: ' + reason }));
        setGeneratingQuizLinkId(null);
      }
    })();
  };

  const handleViewMeta = (quiz: quiz) => {
    setSelectedQuiz(quiz);
    setMetaModalOpen(true);
  };

  const handleOpenQuiz = (quiz: quiz) => {
    router.get(`/quiz/attempt/${quiz.link_id}`);
  };

  const handleDelete = (target: quiz) => {
    if (!confirm('Delete this quiz? This cannot be undone.')) return;
    fetch(route('quiz.delete', { id: target.id }), {
      method: 'DELETE',
      headers: { ...csrfHeaders() },
      credentials: 'include',
    })
      .then((response) => response.json())
      .then((data) => {
        if (data.success) {
          setQuizzes((prev) => prev.filter((q) => q.id !== target.id));
        } else {
          setError('Could not delete that quiz. Please try again.');
        }
      })
      .catch(() => setError('Could not delete that quiz. Please try again.'));
  };

  if (loading) {
    return (
      <p className="flex items-center gap-2 py-8 text-muted-foreground" role="status">
        <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> Loading your quizzes
      </p>
    );
  }

  if (error && quizzes.length === 0) {
    return (
      <p className="margin-rule py-3 pl-4 font-medium text-destructive" role="alert">{error}</p>
    );
  }

  if (quizzes.length === 0) {
    return (
      <div className="rounded border border-dashed p-8">
        <p className="font-medium">No quizzes yet.</p>
        <p className="text-muted-foreground">Pick documents and sections above, then create your first one.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
      <ul className="divide-y border-y">
        {quizzes.map((quiz) => {
          const inactive = quiz.availability_status !== 'active' && !quiz.is_attempted;
          const progress = progressMap[quiz.link_id] ?? [];
          const generating = generatingQuizLinkId === quiz.link_id;
          return (
            <li key={quiz.id} className="space-y-3 py-4">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="flex items-center gap-2 text-lg font-semibold">
                    <span className="truncate">{quiz.title}</span>
                    {quiz.requires_passcode && <Lock className="size-4 shrink-0 text-muted-foreground" aria-label="Passcode required" />}
                  </h3>
                  {quiz.description && <p className="line-clamp-2 text-muted-foreground">{quiz.description}</p>}
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground tabular-nums">
                    <span className="capitalize">{quiz.question_format || 'Standard'}</span>
                    <span className="flex items-center gap-1"><Clock className="size-3.5" aria-hidden="true" />{quiz.time_limit ? `${quiz.time_limit} min` : 'No time limit'}</span>
                    <span className="flex items-center gap-1"><Calendar className="size-3.5" aria-hidden="true" />{new Date(quiz.created_at).toLocaleDateString()}</span>
                    {quiz.is_attempted && <span className="font-semibold text-foreground">Completed</span>}
                    {quiz.availability_status === 'scheduled' && quiz.start_time && (
                      <span className="font-semibold text-foreground">Opens {new Date(quiz.start_time).toLocaleString()}</span>
                    )}
                    {quiz.availability_status === 'expired' && !quiz.is_attempted && (
                      <span className="flex items-center gap-1 font-semibold text-destructive">
                        <AlertCircle className="size-3.5" aria-hidden="true" />
                        Closed{quiz.end_time ? ` ${new Date(quiz.end_time).toLocaleString()}` : ''}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
                  {quiz.is_attempted ? (
                    <Button asChild className="min-h-11 flex-1 sm:min-h-0 sm:flex-none">
                      <Link href={`/attempts/${quiz.attempt_id}`}><HistoryIcon aria-hidden="true" /> View results</Link>
                    </Button>
                  ) : (
                    <Button className="min-h-11 flex-1 sm:min-h-0 sm:flex-none" onClick={() => handleOpenQuiz(quiz)} disabled={inactive}>
                      {quiz.availability_status === 'scheduled' ? 'Scheduled' : quiz.availability_status === 'expired' ? 'Expired' : (
                        <><Play aria-hidden="true" /> {quiz.has_draft ? 'Resume' : 'Start'}</>
                      )}
                    </Button>
                  )}
                  <Button variant="outline" className="min-h-11 flex-1 sm:min-h-0 sm:flex-none" onClick={() => handleGenerate(quiz)} disabled={!!generatingQuizLinkId}>
                    {generating ? <Loader2 className="motion-safe:animate-spin" aria-hidden="true" /> : <Settings aria-hidden="true" />} Generate
                  </Button>
                  <Button variant="ghost" size="icon" className="size-11 sm:size-9" onClick={() => handleViewMeta(quiz)} aria-label={`Details for ${quiz.title}`}>
                    <Eye aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(quiz)} aria-label={`Delete ${quiz.title}`} className="size-11 hover:text-destructive sm:size-9">
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {progress.length > 0 && (
                <div className="space-y-1" role="status">
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {doneMap[quiz.link_id] ? 'Questions ready' : `Generating questions: ${progress.length} of ${progress[0].total}`}
                  </p>
                  <div className="h-1.5 w-full rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={progress[0].total} aria-valuenow={progress.length}>
                    <div className="h-1.5 rounded-full bg-primary transition-[width] duration-300" style={{ width: `${(progress.length / progress[0].total) * 100}%` }} />
                  </div>
                  {errorMap[quiz.link_id] && <p className="text-sm font-medium text-destructive">{errorMap[quiz.link_id]}</p>}
                </div>
              )}
              {progress.length === 0 && errorMap[quiz.link_id] && (
                <p className="text-sm font-medium text-destructive" role="alert">{errorMap[quiz.link_id]}</p>
              )}
            </li>
          );
        })}
      </ul>

      {metaModalOpen && selectedQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 sm:p-6" onClick={() => setMetaModalOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="quiz-details-title" className="w-full max-h-[90dvh] max-w-md space-y-4 overflow-y-auto rounded border bg-card p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
            <h3 id="quiz-details-title" className="text-xl font-semibold">Quiz details</h3>
            <dl className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
              <div><dt className="text-sm text-muted-foreground">Title</dt><dd className="font-medium">{selectedQuiz.title}</dd></div>
              <div><dt className="text-sm text-muted-foreground">Format</dt><dd className="font-medium capitalize">{selectedQuiz.question_format || 'N/A'}</dd></div>
              <div><dt className="text-sm text-muted-foreground">Time limit</dt><dd className="font-medium tabular-nums">{selectedQuiz.time_limit ? `${selectedQuiz.time_limit} min` : 'No limit'}</dd></div>
              <div><dt className="text-sm text-muted-foreground">Created</dt><dd className="font-medium tabular-nums">{new Date(selectedQuiz.created_at).toLocaleString()}</dd></div>
            </dl>
            {selectedQuiz.description && <p className="text-muted-foreground">{selectedQuiz.description}</p>}
            <div className="flex justify-end">
              <Button onClick={() => setMetaModalOpen(false)}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
