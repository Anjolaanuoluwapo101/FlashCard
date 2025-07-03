import React, { useState, useEffect } from 'react';
import { Head, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

type QuestionType = {
  id: number;
  question: string;
  options?: string[];
  answer?: string;
};

export default function StudyBuddyUpload() {
  // File upload form
  const { data, setData, post, processing, errors, reset } = useForm({
    files: [] as File[],
    file_hashes: '',
    title: '',
  });

  // Main state
  const [message, setMessage] = useState('');
  const [quizId, setQuizId] = useState<number | null>(8);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionState, setSessionState] = useState<any>(null);
  const [question, setQuestion] = useState<QuestionType | null>(null);
  const [questionError, setQuestionError] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentMode, setCurrentMode] = useState<string>('objective');
  const [questionIndex, setQuestionIndex] = useState<number>(1);
  const [questionFilter, setQuestionFilter] = useState<'unanswered' | 'answered' | 'all'>('unanswered');
  const [answer, setAnswer] = useState<string>('');
  const [answerFeedback, setAnswerFeedback] = useState<any>(null);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  // File type validation
  const allowedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

  // File input handler
  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage('');
    if (e.target.files && e.target.files.length > 0) {
      const selectedFiles = Array.from(e.target.files);
      for (const file of selectedFiles) {
        if (!allowedTypes.includes(file.type)) {
          setMessage('Only PDF, PPT, PPTX, DOC, and DOCX files are allowed.');
          setData('files', []);
          return;
        }
        if (file.size > 10 * 1024 * 1024) {
          setMessage('File size must not exceed 10MB.');
          setData('files', []);
          return;
        }
      }
      setData('files', selectedFiles);
    }
  };

  // File upload/quiz creation
  const submit: React.FormEventHandler = (e) => {
    e.preventDefault();
    if (data.files.length === 0 && !data.file_hashes.trim()) {
      setMessage('Please select at least one file or enter file hash(es).');
      return;
    }
    setMessage('');
    setQuizId(null);
    setSessionId(null);
    setSessionState(null);
    setQuestion(null);
    setQuestionError('');
    post(route('studybuddy.upload'), {
      forceFormData: true,
      headers: {
        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        'Accept': 'application/json',
        'Content-Type': 'multipart/form-data',
      },
      onSuccess: (resp) => {
        const quiz_id = resp.props?.quiz_id || resp.quiz_id;
        if (quiz_id) setQuizId(quiz_id);
        setMessage('Quiz created. Ready to start Study Buddy session.');
        reset('files', 'file_hashes', 'title');
      },
      onError: () => setMessage('An error occurred during upload.'),
    });
  };

  // Start session
  const handleStartSession = async () => {
    if (!quizId) return;
    setLoading(true);
    setSessionId(null);
    setSessionState(null);
    setQuestion(null);
    setQuestionError('');
    try {
      const resp = await fetch(route('studybuddy.startSession'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          'Accept': 'application/json',
        },
        body: JSON.stringify({ quiz_id: quizId, current_mode: currentMode }),
        credentials: 'same-origin',
      });
      const data = await resp.json();
      if (data.session_id) {
        setSessionId(Number(data.session_id));
        setSessionState(data);
        setMessage('Session started.');
      } else {
        setMessage('Failed to start session. No session_id returned.');
      }
    } catch {
      setMessage('Error starting session.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch question
  const fetchPageQuestion = async (step: number) => {
    if (!sessionId) return;
    setLoading(true);
    setQuestionError('');
    setAnswer('');
    setAnswerFeedback(null);
    try {
      const resp = await fetch(route('studybuddy.nextQuestion', { sessionId, step, filter: questionFilter }), {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        credentials: 'same-origin',
      });
      if (resp.status === 404) {
        setQuestionError('No more questions. You have completed all chunks!');
      } else {
        const data = await resp.json();
        setQuestion(data.question);
        setSessionState((prev: any) => ({ ...prev, ...data }));
        setCurrentMode(data.mode);
        setQuestionIndex(step);
      }
    } catch (e) {
      setQuestionError('Error fetching question: ' + String(e));
    } finally {
      setLoading(false);
    }
  };

  // On session start, fetch first question
  useEffect(() => {
    if (sessionId) fetchPageQuestion(1);
  }, [sessionId]);

  // Toggle mode
  const handleToggleMode = async () => {
    if (!sessionId) return;
    setLoading(true);
    try {
      const resp = await fetch(route('studybuddy.toggleMode', { sessionId }), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          'Accept': 'application/json',
        },
        credentials: 'same-origin',
      });
      if (resp.ok) {
        const data = await resp.json();
        setCurrentMode(data.current_mode);
        setMessage('Mode toggled.');
        setQuestionError('');
      }
    } catch {
      setMessage('Error toggling mode.');
    } finally {
      setLoading(false);
    }
  };

  // Submit/check answer
  const handleCheckAnswer = async () => {
    if (!sessionId || !question) return;
    setSubmittingAnswer(true);
    setAnswerFeedback(null);
    try {
      const resp = await fetch(`/study-buddy/submit-answer/${sessionId}/${question.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          'Accept': 'application/json',
        },
        body: JSON.stringify({ answer }),
        credentials: 'same-origin',
      });
      const data = await resp.json();
      setAnswerFeedback(data);
    } catch {
      setAnswerFeedback({ error: 'Error submitting answer.' });
    } finally {
      setSubmittingAnswer(false);
    }
  };

  // Render answer input
  const renderAnswerInput = () => {
    if (!question) return null;
    if (question.options) {
      // Objective
      return (
        <div className="mb-2">
          {question.options.map((opt: string, idx: number) => (
            <label key={idx} className="block">
              <input
                type="radio"
                name="answer"
                value={opt}
                checked={answer === opt}
                onChange={() => setAnswer(opt)}
                disabled={!!answerFeedback}
              />{' '}
              {opt}
            </label>
          ))}
        </div>
      );
    } else {
      // Theory
      return (
        <textarea
          className="w-full border rounded p-2 mb-2"
          rows={4}
          value={answer}
          onChange={e => setAnswer(e.target.value)}
          disabled={!!answerFeedback}
        />
      );
    }
  };

  // Render answer feedback
  const renderAnswerFeedback = () => {
    if (!answerFeedback) return null;
    if (answerFeedback.error) {
      return <div className="text-red-600">{answerFeedback.error}</div>;
    }
    return (
      <div className="mt-2 p-2 border rounded bg-gray-50">
        {answerFeedback.verdict && (
          <div>
            <b>Result:</b> {answerFeedback.verdict}
          </div>
        )}
        {answerFeedback.similarity !== undefined && (
          <div>
            <b>Similarity:</b> {answerFeedback.similarity}%
          </div>
        )}
        {answerFeedback.isCorrect !== undefined && (
          <div>
            <b>Correct:</b> {answerFeedback.isCorrect ? 'Yes' : 'No'}
          </div>
        )}
        {answerFeedback.aiFeedback && (
          <div>
            <b>AI Feedback:</b> {answerFeedback.aiFeedback}
          </div>
        )}
        {answerFeedback.correct_answer && (
          <div>
            <b>Correct Answer:</b> {answerFeedback.correct_answer}
          </div>
        )}
      </div>
    );
  };

  return (
    <AuthLayout title="Study Buddy Upload" description="Upload files or enter file hashes to start a Study Buddy session">
      <Head title="Study Buddy Upload" />
      {/* File upload form */}
      <form onSubmit={submit} className="flex flex-col gap-6" encType="multipart/form-data">
        <div className="grid gap-2">
          <Label htmlFor="files">Select Files</Label>
          <Input
            id="files"
            name="files[]"
            type="file"
            multiple
            onChange={onFileChange}
            disabled={processing}
          />
          <InputError message={errors.files} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="file_hashes">Or Enter File Hash(es) (comma separated)</Label>
          <Input
            id="file_hashes"
            name="file_hashes"
            type="text"
            value={data.file_hashes}
            onChange={e => setData('file_hashes', e.target.value)}
            placeholder="e.g. 123abc,456def"
            disabled={processing}
          />
          <InputError message={errors.file_hashes} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="title">Quiz Title</Label>
          <Input
            id="title"
            name="title"
            type="text"
            value={data.title}
            onChange={e => setData('title', e.target.value)}
            placeholder="Enter a title for your quiz"
            required
            disabled={processing}
          />
          <InputError message={errors.title} />
        </div>
        <Button type="submit" disabled={processing}>
          {processing ? 'Processing...' : 'Start Study Buddy'}
        </Button>
        {message && <p className="text-green-600">{message}</p>}
      </form>

      {/* Start session button */}
      {!sessionId && (
        <div className="mt-6">
          <Button onClick={handleStartSession} disabled={loading}>
            {loading ? 'Starting Session...' : 'Start Study Buddy Session'}
          </Button>
        </div>
      )}

      {/* Session and question UI */}
      {sessionId && (
        <div className="mt-8 p-4 border rounded bg-gray-50">
          {/* Filter Toggle UI */}
          <div className="mb-4 flex gap-4 items-center">
            <span className="font-semibold">Show:</span>
            <label>
              <input type="radio" name="questionFilter" value="unanswered" checked={questionFilter === 'unanswered'} onChange={() => setQuestionFilter('unanswered')} /> Unanswered
            </label>
            <label>
              <input type="radio" name="questionFilter" value="answered" checked={questionFilter === 'answered'} onChange={() => setQuestionFilter('answered')} /> Answered
            </label>
            <label>
              <input type="radio" name="questionFilter" value="all" checked={questionFilter === 'all'} onChange={() => setQuestionFilter('all')} /> All
            </label>
          </div>
          <div className="flex gap-2 mb-2">
            <Button onClick={handleToggleMode} variant="secondary" disabled={loading}>
              Toggle Mode ({currentMode})
            </Button>
          </div>
          {questionError && <p className="text-red-600 mt-2">{questionError}</p>}
          {question && (
            <div className="mt-4 p-3 border rounded bg-white">
              <h3 className="font-semibold mb-2">Question</h3>
              <div className="mb-2">{question.question}</div>
              {renderAnswerInput()}
              <Button
                onClick={handleCheckAnswer}
                disabled={submittingAnswer || !answer || !!answerFeedback}
              >
                {submittingAnswer ? 'Checking...' : 'Check Answer'}
              </Button>
              {renderAnswerFeedback()}
              <div className="mt-4 flex gap-2">
                <Button
                  onClick={() => fetchPageQuestion(Math.max(1, questionIndex - 1))}
                  disabled={questionIndex <= 1 || loading}
                  variant="outline"
                >
                  Previous
                </Button>
                <Button
                  onClick={() => fetchPageQuestion(questionIndex + 1)}
                  disabled={loading}
                  variant="outline"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </AuthLayout>
  );
}

