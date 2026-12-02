import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { AlertCircle, ChevronLeft, ChevronRight, RotateCcw, CheckCircle2, XCircle, LayoutGrid, Type, Layers, Loader2 } from 'lucide-react';
import { csrfHeaders } from '@/lib/csrf';

const COMPLEXITY_LEVELS = [1, 2, 3] as const;

interface Question {
    id: number;
    type?: 'objective' | 'theory';
    question: string;
    options?: string[];
    answer?: string;
}

interface ActiveSessionProps {
    quizId: number;
    initialMode?: string;
    onExit: () => void;
}

export default function ActiveSession({ quizId, initialMode = 'objective', onExit }: ActiveSessionProps) {
    const [sessionId, setSessionId] = useState<number | null>(null);
    const [question, setQuestion] = useState<Question | null>(null);
    const [currentMode, setCurrentMode] = useState(initialMode);
    const [questionIndex, setQuestionIndex] = useState(1);
    const [questionFilter, setQuestionFilter] = useState<'unanswered' | 'answered' | 'all'>('unanswered');
    const [answer, setAnswer] = useState('');
    const [feedback, setFeedback] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [generating, setGenerating] = useState(false);
    const [quizData, setQuizData] = useState<any>(null);
    const [currentChunk, setCurrentChunk] = useState(0);

    useEffect(() => {
        startOrResumeSession();
    }, [quizId]);

    useEffect(() => {
        if (sessionId) {
            fetchQuestion(sessionId, 1);
        }
    }, [questionFilter]);

    const startOrResumeSession = async () => {
        setLoading(true);
        try {
            const response = await fetch(route('studybuddy.startSession'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...csrfHeaders(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ quiz_id: quizId, current_mode: currentMode }),
            });
            const data = await response.json();
            if (data.session_id) {
                setSessionId(data.session_id);
                setQuizData(data.quiz);
                fetchQuestion(data.session_id, 1);
            }
        } catch {
            setError('Failed to start session.');
            setLoading(false);
        }
    };

    const handleGenerateMissing = async () => {
        if (!sessionId) return;
        setGenerating(true);
        setError('');
        try {
            const response = await fetch(route('studybuddy.generateMissing', { sessionId }), {
                method: 'POST',
                headers: { 'Accept': 'application/json', ...csrfHeaders() },
                credentials: 'include',
            });
            if (!response.ok) throw new Error('Generation failed');
            await fetchQuestion(sessionId, 1);
        } catch (err) {
            console.error('Generate questions failed:', err);
            setError('Could not generate questions. Please try again.');
        } finally {
            setGenerating(false);
        }
    };

    const fetchQuestion = async (sid: number, step: number) => {
        setLoading(true);
        setError('');
        setFeedback(null);
        setAnswer('');
        try {
            const response = await fetch(route('studybuddy.nextQuestion', { sessionId: sid, step, filter: questionFilter }), {
                headers: { 'Accept': 'application/json' },
            });
            if (response.status === 404) {
                setError('No more questions found with the current filter.');
                setQuestion(null);
            } else {
                const data = await response.json();
                setQuestion({ ...data.question, type: data.type });
                setQuestionIndex(step);
                setCurrentMode(data.mode);
                if (data.chunk_index !== undefined) {
                    setCurrentChunk(data.chunk_index);
                }
            }
        } catch {
            setError('Failed to fetch question.');
        } finally {
            setLoading(false);
        }
    };

    const handleToggleMode = async () => {
        if (!sessionId) return;
        setLoading(true);
        try {
            const response = await fetch(route('studybuddy.toggleMode', { sessionId }), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...csrfHeaders(),
                    'Accept': 'application/json',
                },
            });
            if (response.ok) {
                const data = await response.json();
                setCurrentMode(data.current_mode);
                fetchQuestion(sessionId, 1);
            }
        } catch {
            setError('Failed to toggle mode.');
            setLoading(false);
        }
    };

    const handleJumpToSection = async (index: number) => {
        if (!sessionId) return;
        setLoading(true);
        try {
            const response = await fetch(route('studybuddy.jumpSection', { sessionId }), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...csrfHeaders(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ section_index: index }),
            });
            if (response.ok) {
                fetchQuestion(sessionId, 1);
            }
        } catch {
            setError('Failed to jump to section.');
            setLoading(false);
        }
    };

    const handleSubmitAnswer = async () => {
        if (!sessionId || !question || !answer) return;
        setSubmitting(true);
        try {
            const response = await fetch(route('studybuddy.checkAnswer', { sessionId, questionId: question.id }), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...csrfHeaders(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ answer, type: question.type }),
            });
            const data = await response.json();
            setFeedback(data);
        } catch {
            setError('Failed to submit answer.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleTagComplexity = async (level: number) => {
        if (!sessionId || !question) return;
        try {
            await fetch(route('studybuddy.tagComplexity', { sessionId, questionId: question.id }), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...csrfHeaders(),
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ complexity: level, type: question.type }),
            });
        } catch {
            console.error('Failed to tag complexity');
        }
    };

    const renderModeIcon = () => {
        switch (currentMode) {
            case 'theory': return <Type aria-hidden="true" />;
            case 'mixed': return <Layers aria-hidden="true" />;
            default: return <LayoutGrid aria-hidden="true" />;
        }
    };

    // The backend has used several keys for the verdict over time, so accept all of them.
    const isCorrect = Boolean(
        feedback && (feedback.is_correct || feedback.isCorrect || feedback.result === 'correct' || feedback.verdict === 'correct'),
    );
    const isBusy = loading || submitting;

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            {/* Navigation & Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
                <Button variant="ghost" size="sm" className="-ml-2 min-h-11" onClick={onExit}>
                    <ChevronLeft aria-hidden="true" />
                    Back to sessions
                </Button>

                <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                    {quizData?.chunk_ids?.length > 1 && (
                        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
                            <label htmlFor="session-section" className="text-sm text-muted-foreground">Section</label>
                            <select
                                id="session-section"
                                className="h-11 min-w-0 flex-1 rounded border sm:h-9 sm:max-w-56 sm:flex-none border-input bg-card px-2 text-sm focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setCurrentChunk(val);
                                    handleJumpToSection(val);
                                }}
                                value={currentChunk}
                            >
                                {quizData.chunks && quizData.chunks.length > 0 ? (
                                    quizData.chunks.map((chunk: any, idx: number) => (
                                        <option key={idx} value={idx}>
                                            {idx + 1}. {chunk.summary ? (chunk.summary.length > 40 ? chunk.summary.substring(0, 40) + '...' : chunk.summary) : 'Overview'}
                                        </option>
                                    ))
                                ) : (
                                    quizData.chunk_ids.map((_: any, idx: number) => (
                                        <option key={idx} value={idx}>Section {idx + 1}</option>
                                    ))
                                )}
                            </select>
                        </div>
                    )}

                    <Button variant="outline" size="sm" className="min-h-11 sm:min-h-0" onClick={handleToggleMode}>
                        {renderModeIcon()}
                        <span className="capitalize">{currentMode} mode</span>
                    </Button>
                </div>
            </div>

            <section className="relative min-h-96 rounded border bg-card" aria-busy={isBusy}>
                {/* Loading overlay: calm, no motion beyond the spinner */}
                {isBusy && (
                    <div
                        className="absolute inset-0 z-10 flex items-center justify-center gap-2 rounded bg-card/85 text-muted-foreground"
                        role="status"
                    >
                        <Loader2 className="size-5 motion-safe:animate-spin" aria-hidden="true" />
                        {submitting ? 'Checking your answer' : 'Loading'}
                    </div>
                )}

                <header className="space-y-4 border-b p-4 sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm font-semibold tracking-wider text-muted-foreground uppercase tabular-nums">
                            Question {questionIndex}
                        </p>
                        <div role="group" aria-label="Show questions" className="flex rounded border">
                            {(['unanswered', 'answered', 'all'] as const).map((f) => (
                                <button
                                    key={f}
                                    type="button"
                                    aria-pressed={questionFilter === f}
                                    onClick={() => setQuestionFilter(f)}
                                    className={`min-h-11 px-3 text-sm capitalize sm:min-h-8 transition-colors duration-150 first:rounded-l last:rounded-r focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none ${
                                        questionFilter === f ? 'bg-accent font-semibold' : 'text-muted-foreground hover:bg-accent/60'
                                    }`}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>
                    </div>
                    <h2 className="max-w-prose text-xl leading-snug font-bold break-words sm:text-2xl">{question?.question}</h2>
                </header>

                <div className="space-y-6 p-4 sm:p-8">
                    {question?.options ? (
                        <div className="grid gap-2" role="radiogroup" aria-label="Answer options">
                            {question.options.map((option, idx) => {
                                const isSelected = answer === option;
                                const inputId = `option-${question.id}-${idx}`;
                                return (
                                    <label
                                        key={idx}
                                        htmlFor={inputId}
                                        className={`flex min-h-14 items-center gap-3 rounded border py-2 pr-4 pl-3 break-words sm:min-h-12 transition-colors duration-150 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 ${
                                            isSelected ? 'border-primary bg-accent' : 'border-border'
                                        } ${feedback ? 'cursor-default' : 'cursor-pointer hover:bg-accent/60'}`}
                                    >
                                        <input
                                            id={inputId}
                                            type="radio"
                                            name={`question-${question.id}`}
                                            value={option}
                                            checked={isSelected}
                                            disabled={!!feedback}
                                            onChange={() => setAnswer(option)}
                                            className="sr-only"
                                        />
                                        <span
                                            className={`flex size-7 shrink-0 items-center justify-center rounded border text-sm font-semibold ${
                                                isSelected ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground'
                                            }`}
                                            aria-hidden="true"
                                        >
                                            {String.fromCharCode(65 + idx)}
                                        </span>
                                        <span className={isSelected ? 'font-medium' : ''}>{option}</span>
                                    </label>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <Label htmlFor="session-answer">Your answer</Label>
                            <textarea
                                id="session-answer"
                                className="min-h-44 w-full resize-y rounded border border-input bg-card p-4 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60"
                                placeholder="Explain it in your own words"
                                value={answer}
                                onChange={(e) => setAnswer(e.target.value)}
                                disabled={!!feedback}
                            />
                            <p className="text-sm text-muted-foreground">At least 20 characters.</p>
                        </div>
                    )}

                    {feedback && (
                        <div className="margin-rule space-y-5 rounded border bg-background py-4 pr-4 pl-6 sm:py-6 sm:pr-6 sm:pl-8" role="status">
                            <div className="space-y-1">
                                <p className={`flex items-center gap-2 text-xl font-semibold ${isCorrect ? 'text-success' : 'text-destructive'}`}>
                                    {isCorrect
                                        ? <CheckCircle2 className="size-6" aria-hidden="true" />
                                        : <XCircle className="size-6" aria-hidden="true" />}
                                    {isCorrect ? 'Correct' : 'Incorrect'}
                                </p>
                                {feedback.similarity !== undefined && feedback.similarity !== null && (
                                    <p className="text-sm text-muted-foreground tabular-nums">
                                        {feedback.similarity}% similar to the reference answer
                                    </p>
                                )}
                            </div>

                            {feedback.aiFeedback && (
                                <p className="max-w-prose leading-relaxed">{feedback.aiFeedback}</p>
                            )}

                            {feedback.correct_answer && (
                                <div className="space-y-1 border-t pt-4">
                                    <p className="text-sm font-semibold text-muted-foreground">Reference answer</p>
                                    <p className="max-w-prose leading-relaxed">{feedback.correct_answer}</p>
                                </div>
                            )}

                            <div className="space-y-2 border-t pt-4">
                                <p className="text-sm font-semibold text-muted-foreground">How hard was this one?</p>
                                <div className="flex flex-wrap gap-2">
                                    {COMPLEXITY_LEVELS.map((lvl) => (
                                        <Button
                                            key={lvl}
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="min-h-11 sm:min-h-0"
                                            onClick={() => handleTagComplexity(lvl)}
                                        >
                                            Level {lvl}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <footer className="space-y-4 border-t p-4 sm:p-8">
                    {error && (
                        <p className="flex items-center gap-2 text-sm text-destructive" role="alert">
                            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                            {error}
                        </p>
                    )}
                    {error && !question && (
                        <Button variant="outline" onClick={handleGenerateMissing} disabled={generating || loading}>
                            {generating && <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />}
                            {generating ? 'Generating questions' : 'Generate questions'}
                        </Button>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Button
                            variant="outline"
                            size="lg"
                            onClick={() => fetchQuestion(sessionId!, Math.max(1, questionIndex - 1))}
                            disabled={questionIndex <= 1 || loading}
                        >
                            <ChevronLeft aria-hidden="true" />
                            Previous
                        </Button>

                        {!feedback ? (
                            <Button
                                size="lg"
                                onClick={handleSubmitAnswer}
                                disabled={submitting || !answer || loading}
                            >
                                {submitting ? 'Checking' : 'Check answer'}
                            </Button>
                        ) : (
                            <Button
                                size="lg"
                                variant="outline"
                                onClick={() => {
                                    setFeedback(null);
                                    setAnswer('');
                                }}
                            >
                                <RotateCcw aria-hidden="true" />
                                Try again
                            </Button>
                        )}

                        <Button
                            size="lg"
                            variant={feedback ? 'default' : 'outline'}
                            onClick={() => fetchQuestion(sessionId!, questionIndex + 1)}
                            disabled={loading}
                        >
                            Next
                            <ChevronRight aria-hidden="true" />
                        </Button>
                    </div>
                </footer>
            </section>
        </div>
    );
}
