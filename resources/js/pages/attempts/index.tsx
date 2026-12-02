import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import { ChevronRight, History } from 'lucide-react';

interface Quiz {
    id: number;
    title: string;
}

interface Attempt {
    id: number;
    quiz_id: number;
    total_score: string;
    objective_score: string;
    theory_score: string;
    grading_status: string;
    submitted_at: string;
    quiz: Quiz;
}

interface PaginationLinks {
    url: string | null;
    label: string;
    active: boolean;
}

interface ModuleProgress {
    module_id: number;
    module_name: string;
    file_count: number;
    total_questions: number;
    mastered_questions: number;
    struggling_questions: number;
    mastery_percent: number;
}

interface Props {
    initialAttempts: {
        data: Attempt[];
        links: PaginationLinks[];
    };
    moduleProgress: ModuleProgress[];
}

const STATUS_STYLES: Record<string, string> = {
    completed: 'bg-success/10 text-success',
    failed: 'bg-destructive/10 text-destructive',
};
const DEFAULT_STATUS_STYLE = 'bg-warning/20 text-foreground';

const STATUS_LABELS: Record<string, string> = {
    completed: 'Graded',
    failed: 'Grading failed',
    needs_review: 'Needs review',
    pending: 'Waiting to be graded',
    in_progress: 'Grading',
};

// Laravel sends pagination labels as HTML entities; map the known ones instead of injecting markup.
const paginationLabel = (label: string): string => label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/<[^>]*>/g, '');

const formatSubmitted = (value: string): string =>
    new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function Index({ initialAttempts, moduleProgress }: Props) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Quiz History', href: '/quiz/attempts' }]}>
            <Head title="My Quiz Attempts" />

            <div className="mx-auto w-full max-w-5xl space-y-10 px-4 py-6 sm:px-6 sm:py-8">
                <header>
                    <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Quiz history</h1>
                    <p className="mt-1 text-muted-foreground">Review your past attempts and the feedback you got.</p>
                </header>

                {moduleProgress.length > 0 && (
                    <section aria-labelledby="modules-heading" className="space-y-4">
                        <h2 id="modules-heading" className="font-display text-xl font-semibold">
                            Where you stand in each module
                        </h2>
                        <ul className="grid gap-4 md:grid-cols-2">
                            {moduleProgress.map((mod) => (
                                <li key={mod.module_id} className="rounded-lg border bg-card p-4 sm:p-5">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <h3 className="truncate font-semibold">{mod.module_name}</h3>
                                            <p className="text-sm text-muted-foreground">
                                                {mod.file_count === 1 ? '1 file' : `${mod.file_count} files`}
                                            </p>
                                        </div>
                                        <span className="shrink-0 font-display text-2xl font-bold tabular-nums">{mod.mastery_percent}%</span>
                                    </div>
                                    <div
                                        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary"
                                        role="progressbar"
                                        aria-label={`${mod.module_name} mastery`}
                                        aria-valuenow={mod.mastery_percent}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                    >
                                        <div className="h-full bg-primary" style={{ width: `${mod.mastery_percent}%` }} />
                                    </div>
                                    <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                                        <div className="flex gap-1.5">
                                            <dt className="text-muted-foreground">Questions</dt>
                                            <dd className="font-medium tabular-nums">{mod.total_questions}</dd>
                                        </div>
                                        <div className="flex gap-1.5">
                                            <dt className="text-muted-foreground">Mastered</dt>
                                            <dd className="font-medium text-success tabular-nums">{mod.mastered_questions}</dd>
                                        </div>
                                        <div className="flex gap-1.5">
                                            <dt className="text-muted-foreground">Struggling</dt>
                                            <dd className="font-medium tabular-nums">{mod.struggling_questions}</dd>
                                        </div>
                                    </dl>
                                    <Button asChild variant="outline" className="mt-4 min-h-11 w-full sm:w-auto">
                                        <Link href="/study-buddy">Practise weak questions</Link>
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <section aria-labelledby="attempts-heading" className="space-y-4">
                    <h2 id="attempts-heading" className="font-display text-xl font-semibold">
                        Recent attempts
                    </h2>

                    {initialAttempts.data.length > 0 ? (
                        <ul className="divide-y rounded-lg border bg-card">
                            {initialAttempts.data.map((attempt) => (
                                <li key={attempt.id}>
                                    <Link
                                        href={`/quiz/attempts/${attempt.id}`}
                                        className="flex items-center gap-3 p-4 hover:bg-secondary/60 focus-visible:bg-secondary/60 focus-visible:outline-none sm:gap-4 sm:p-5"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-medium">{attempt.quiz?.title || 'Deleted quiz'}</p>
                                            <p className="text-sm text-muted-foreground">{formatSubmitted(attempt.submitted_at)}</p>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                Objective {attempt.objective_score} · Theory {attempt.theory_score}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                                            <span className="font-display text-xl font-bold tabular-nums">{attempt.total_score}</span>
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[attempt.grading_status] ?? DEFAULT_STATUS_STYLE}`}
                                            >
                                                {STATUS_LABELS[attempt.grading_status] ?? attempt.grading_status}
                                            </span>
                                        </div>
                                        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="rounded-lg border border-dashed p-8 text-center sm:p-12">
                            <History className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
                            <p className="mt-3 font-medium">No attempts yet</p>
                            <p className="mt-1 text-muted-foreground">Take a quiz and your results will show up here.</p>
                            <Button asChild className="mt-5 min-h-11">
                                <Link href="/file/show">Create your first quiz</Link>
                            </Button>
                        </div>
                    )}

                    {initialAttempts.data.length > 0 && initialAttempts.links.length > 3 && (
                        <nav aria-label="Pagination" className="flex flex-wrap justify-center gap-2 pt-2">
                            {initialAttempts.links.map((link, i) => (
                                <Link
                                    key={i}
                                    href={link.url || '#'}
                                    aria-current={link.active ? 'page' : undefined}
                                    className={`flex h-11 min-w-11 items-center justify-center rounded-md border px-3 text-sm font-medium ${
                                        link.active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-secondary'
                                    } ${!link.url ? 'pointer-events-none opacity-40' : ''}`}
                                >
                                    {paginationLabel(link.label)}
                                </Link>
                            ))}
                        </nav>
                    )}
                </section>
            </div>
        </AppLayout>
    );
}
