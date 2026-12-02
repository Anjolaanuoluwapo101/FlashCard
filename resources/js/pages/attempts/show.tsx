import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';
import { useEffect } from 'react';

const POLL_INTERVAL_MS = 4000;
const IN_PROGRESS_STATUSES = ['pending', 'in_progress'];
const GOOD_ACCURACY_PERCENT = 70;

interface Response {
    id: number;
    question_type: 'objective' | 'theory';
    score: string;
    is_correct: boolean;
    grading_notes: string;
    question_text: string;
    options: string[] | null;
    user_answer: {
        option_text?: string;
        answer_text?: string;
    };
    correct_answer: string;
}

interface Props {
    attempt: {
        id: number;
        total_score: string;
        objective_score: string;
        theory_score: string;
        grading_status: string;
        quiz: {
            title: string;
        };
    };
    responses: Response[];
}

const STATUS_LABELS: Record<string, string> = {
    completed: 'Graded',
    failed: 'Grading failed',
    needs_review: 'Needs review',
    pending: 'Waiting to be graded',
    in_progress: 'Grading',
};

export default function Show({ attempt, responses }: Props) {
    // Theory grading runs after the submit response, so keep refreshing until it settles.
    useEffect(() => {
        if (!IN_PROGRESS_STATUSES.includes(attempt.grading_status)) return;
        const timer = setInterval(() => router.reload({ only: ['attempt', 'responses'] }), POLL_INTERVAL_MS);
        return () => clearInterval(timer);
    }, [attempt.grading_status]);

    const totalCorrect = responses.filter((r) => r.is_correct).length;
    const totalQuestions = responses.length;
    const accuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
    const grading = IN_PROGRESS_STATUSES.includes(attempt.grading_status);

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Quiz History', href: '/quiz/attempts' },
                { title: 'Review Results', href: '#' },
            ]}
        >
            <Head title={`Results: ${attempt.quiz.title}`} />

            <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
                <header className="space-y-4">
                    <Link href="/quiz/attempts" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm font-medium text-primary">
                        <ChevronLeft className="size-4" aria-hidden="true" /> Quiz history
                    </Link>
                    <div>
                        <h1 className="font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl">{attempt.quiz.title}</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {STATUS_LABELS[attempt.grading_status] ?? attempt.grading_status}
                            {grading && ' · this page updates on its own'}
                        </p>
                    </div>

                    <div className="rounded-lg border bg-card p-4 sm:p-6">
                        <p className="text-sm text-muted-foreground">Total score</p>
                        <p className="font-display text-4xl font-bold tabular-nums sm:text-5xl">{attempt.total_score}</p>
                        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 text-sm sm:grid-cols-4">
                            <div>
                                <dt className="text-muted-foreground">Objective</dt>
                                <dd className="font-medium tabular-nums">{attempt.objective_score}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Theory</dt>
                                <dd className="font-medium tabular-nums">{attempt.theory_score}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Correct</dt>
                                <dd className="font-medium tabular-nums">
                                    {totalCorrect} of {totalQuestions}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Accuracy</dt>
                                <dd className={`font-medium tabular-nums ${accuracy >= GOOD_ACCURACY_PERCENT ? 'text-success' : ''}`}>{accuracy}%</dd>
                            </div>
                        </dl>
                    </div>
                </header>

                <section aria-labelledby="breakdown-heading" className="space-y-4">
                    <h2 id="breakdown-heading" className="font-display text-xl font-semibold">
                        Question by question
                    </h2>

                    <ol className="space-y-4">
                        {responses.map((resp, index) => (
                            <li key={resp.id} className="overflow-hidden rounded-lg border bg-card">
                                <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5 text-sm sm:px-5">
                                    <span className="text-muted-foreground">
                                        Question {index + 1}, {resp.question_type === 'objective' ? 'objective' : 'theory'}
                                    </span>
                                    <span
                                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                                            resp.is_correct ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                                        }`}
                                    >
                                        {resp.is_correct ? 'Correct' : 'Incorrect'}, {resp.score} pt
                                    </span>
                                </div>

                                <div className="space-y-4 p-4 sm:p-5">
                                    <h3 className="text-lg leading-snug font-semibold">{resp.question_text}</h3>

                                    <div className="space-y-1">
                                        <p className="text-sm text-muted-foreground">Your answer</p>
                                        <p className="rounded-md bg-secondary/60 p-3 break-words whitespace-pre-wrap">
                                            {resp.question_type === 'objective' ? resp.user_answer.option_text : resp.user_answer.answer_text}
                                        </p>
                                    </div>

                                    {!resp.is_correct && (
                                        <div className="space-y-1">
                                            <p className="text-sm text-muted-foreground">Correct answer</p>
                                            <p className="rounded-md border border-success/40 p-3 break-words whitespace-pre-wrap">{resp.correct_answer}</p>
                                        </div>
                                    )}

                                    {resp.grading_notes && (
                                        <div className="space-y-1 border-l-2 border-primary pl-3">
                                            <p className="text-sm font-medium text-primary">Feedback</p>
                                            <p className="leading-relaxed break-words">{resp.grading_notes}</p>
                                        </div>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ol>
                </section>

                <Button asChild className="min-h-12 w-full sm:w-auto">
                    <Link href="/quiz/attempts">Back to quiz history</Link>
                </Button>
            </div>
        </AppLayout>
    );
}
