import React from 'react';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler, useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import Questions from '@/components/questions/questions';

export default function StudyBuddyUpload() {
  const { data, setData, post, processing, errors, reset } = useForm({
    files: [] as File[],
    file_hashes: '', // comma-separated hashes
    title: '',
  });

  const [message, setMessage] = useState('');
  const [quizId, setQuizId] = useState<number | null>(8);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionState, setSessionState] = useState<any>(null);
  const [step, setStep] = useState<number>(1);
  const [question, setQuestion] = useState<any>(null);
  const [questionError, setQuestionError] = useState('');
  const [loadingSession, setLoadingSession] = useState(false);
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [currentChunk, setCurrentChunk] = useState<number | null>(null);
  const [totalChunks, setTotalChunks] = useState<number | null>(null);
  const [currentMode, setCurrentMode] = useState<string>('objective');
  const [questionIndex, setQuestionIndex] = useState<number>(0);
  const [chunkProgress, setChunkProgress] = useState<any[]>([]);
  const [complexity, setComplexity] = useState<number | null>(null);
  const [tagging, setTagging] = useState(false);
  const [questionFilter, setQuestionFilter] = useState<'unanswered' | 'answered' | 'all'>('unanswered');

  const allowedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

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

  const submit: FormEventHandler = (e) => {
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
        setMessage('Quiz created. Ready to start Study Buddy session.');
        // @ts-ignore
        const quiz_id = resp.props?.quiz_id || resp.quiz_id;
        if (quiz_id) setQuizId(quiz_id);
        reset('files', 'file_hashes', 'title');
      },
      onError: (error) => {
        setMessage('An error occurred during upload.');
      },
    });
  };

  // Start Study Buddy session for quiz
  const handleStartSession = async () => {
    if (!quizId) return;
    setLoadingSession(true);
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
        body: JSON.stringify({ quiz_id: quizId, current_mode: "objective" }),
        credentials: 'same-origin',
      });
      const data = await resp.json();
      console.log('Backend response:', data); // Debug: log backend response
      if (data.session_id) {
        setSessionId(Number(data.session_id));
        setSessionState(data);
        setMessage('Session started.');
      } else {
        setMessage('Failed to start session. No session_id returned.');
      }
    } catch (e) {
      setMessage('Error starting session.');
    } finally {
      setLoadingSession(false);
    }
  };

  // Load first question when sessionId is set
  React.useEffect(() => {
    if (sessionId) {
      fetchPageQuestions(1);
    }
  }, [sessionId]);

  // Fetch session progress (for chunk navigation)\
  //Not in use currently 
  const fetchSessionProgress = async () => {
    if (!sessionId) return;
    try {
      const resp = await fetch(route('studybuddy.progress', { sessionId }), {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        credentials: 'same-origin',
      });
      if (resp.ok) {
        const data = await resp.json();
        setCurrentChunk(data.current_chunk);
        setTotalChunks(data.total_chunks);
        setChunkProgress(data.chunk_progress || []);

      }
    } catch { }
  };

  // Fetch next question for session (auto-advance or by step)
  const fetchPageQuestions = async (step: number) => {
    if (!sessionId) return;
    // Clamp step to at least 1
    const safeStep = Math.max(1, step);
    setStep(safeStep);
    console.log("Fetching in the question: " + safeStep);
    setLoadingQuestion(true);
    setQuestionError('');
    setTagging(false);
    try {
      const resp2 = await fetch(route('studybuddy.nextQuestion', { sessionId, step: safeStep, filter: questionFilter }),{
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        credentials: 'same-origin'
      });
      if (resp2.status === 404) {
        setQuestionError('No more questions. You have completed all chunks!');
        fetchSessionProgress(); 
      } else {
        const data = await resp2.json();
        setQuestion(data.question);
        setSessionState((prev: any) => ({ ...prev, ...data }));
        setCurrentChunk(data.chunk_index + 1); // 1-based for UI
        setCurrentMode(data.mode);
        setQuestionIndex(safeStep); // update for navigation
        fetchSessionProgress();
      }
    } catch (e) {
      setQuestionError('Error fetching next question: ' + String(e));
    } finally {
      setLoadingQuestion(false);
    }
  };

  // Tag question complexity
  const handleTagComplexity = async (level: number) => {
    if (!sessionId || !question?.id) return;
    setTagging(true);
    try {
      const resp = await fetch(route('studybuddy.tagComplexity', { sessionId, questionId: question.id }), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          'Accept': 'application/json',
        },
        body: JSON.stringify({ complexity: level }),
        credentials: 'same-origin',
      });
      if (resp.ok) {
        setComplexity(level);
        setMessage('Complexity tagged!');
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e))
      // setMessage('Error tagging complexity.');
    } finally {
      setTagging(false);
    }
  };

  // Toggle mode (objective/theory)
  const handleToggleMode = async () => {
    if (!sessionId) return;
    setLoadingSession(true);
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
        // setQuestion(null);
        setQuestionError('');
      }
    } catch {
      setMessage('Error toggling mode.');
    } finally {
      setLoadingSession(false);
    }
  };

  return (
    <AuthLayout title="Study Buddy Upload" description="Upload files or enter file hashes to start a Study Buddy session">
      <Head title="Study Buddy Upload" />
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

      {/* After quiz creation, show Start Session button */}
      {!sessionId && (
        <div className="mt-6">
          <Button onClick={handleStartSession} disabled={loadingSession}>
            {loadingSession ? 'Starting Session...' : 'Start Study Buddy Session'}
          </Button>
        </div>
      )}

      {/* After session start, show session state and Next Question button */}
      {sessionId && (
        <div className="mt-8 p-4 border rounded bg-gray-50">
          {/* <h2 className="font-bold mb-2">Session State</h2>
          <pre className="text-xs bg-white p-2 rounded border mb-2 overflow-x-auto">{JSON.stringify(sessionState, null, 2)}</pre> */}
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
          {/* Progress and chunk navigation */}
          <div className="mb-2">
            {currentChunk && totalChunks && (
              <span className="font-semibold">Part {currentChunk} of {totalChunks}</span>
            )}
            {chunkProgress && chunkProgress.length > 0 && (
              <span className="ml-4 text-xs">Progress: {chunkProgress.map((c, i) => `Chunk ${i + 1}: ${c.questions_generated ? 'Ready' : 'Pending'}`).join(' | ')}</span>
            )}
          </div>
          <div className="flex gap-2 mb-2">
            
            <Button onClick={handleToggleMode} variant="secondary" disabled={loadingSession}>
              Toggle Mode ({currentMode})
            </Button>
          </div>
          {questionError && <p className="text-red-600 mt-2">{questionError}</p>}
          {question && (
            <div className="mt-4 p-3 border rounded bg-white">
              <h3 className="font-semibold">Question</h3>
              {/* Render Questions component here */}
              <Questions
                ObjectiveQuestions={question && question.options ? [question] : []}
                TheoryQuestions={question && !question.options ? [question] : []}
                loading={loadingQuestion}
                page={questionIndex}
                totalQuestions={1}
                hasNextPage={true}
                hasPrevPage={questionIndex > 0}
                fetchPageQuestions={fetchPageQuestions}
                quizData={sessionState && sessionState.quiz ? sessionState.quiz : false}
              />
              {/* Complexity Tagging UI */}
              <div className="mt-2 flex gap-2 items-center">
                <span>Tag Complexity:</span>
                {[1, 2, 3].map(level => (
                  <Button key={level} size="sm" variant={complexity === level ? 'default' : 'outline'} disabled={tagging} onClick={() => handleTagComplexity(level)}>
                    {level}
                  </Button>
                ))}
                {complexity && <span className="ml-2 text-green-600">Tagged: {complexity}</span>}
              </div>
            </div>
          )}
        </div>
      )}
    </AuthLayout>
  );
}

