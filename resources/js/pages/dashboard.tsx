import { Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';
import { useState, useEffect, type ReactNode } from 'react';
import {
  Play,
  Check,
  AlertTriangle,
  TrendingUp,
  Folder,
  Upload,
  RotateCw,
} from 'lucide-react';

// --- TYPES ---

interface ModuleItem {
  id: number;
  name: string;
  description?: string | null;
  file_count: number;
  progress_percent: number;
  last_studied_at: string;
}

interface AttemptItem {
  id: number;
  quiz_title: string;
  submitted_at: string | null;
  status: string;
  total_score?: number | null;
}

interface InProgressDraft {
  quiz_id: number;
  title: string;
  link_id: string;
}

interface WeakArea {
  module_id: number;
  module_name: string;
  chunk_id: number | null;
  summary: string | null;
  weak_question_count: number;
}

interface DashboardData {
  modules: ModuleItem[];
  in_progress_draft: InProgressDraft | null;
  recent_attempts: AttemptItem[];
  weak_areas: WeakArea[];
}

// --- CONSTANTS ---

const MASTERED_PERCENT = 100;
const MAX_WEAK_AREAS_SHOWN = 3;
const SKELETON_MODULE_COUNT = 3;

// --- HELPERS ---

const formatDate = (value: string | null | undefined): string =>
  value ? new Date(value).toLocaleDateString() : '—';

const sumWeakQuestions = (areas: WeakArea[]): number =>
  areas.reduce((sum, area) => sum + area.weak_question_count, 0);

const pluralize = (count: number, singular: string, plural: string): string =>
  count === 1 ? singular : plural;

// Status is always conveyed by words (and an icon when mastered), never colour alone.
function ModuleStatus({ percent }: { percent: number }) {
  if (percent >= MASTERED_PERCENT) {
    return (
      <Badge variant="outline" className="border-success/50 text-success">
        <Check aria-hidden="true" /> Mastered
      </Badge>
    );
  }
  if (percent > 0) {
    return <Badge variant="outline">In progress</Badge>;
  }
  return (
    <Badge variant="outline" className="text-muted-foreground">
      Not started
    </Badge>
  );
}

function SectionHeading({ id, children, aside }: { id: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b pb-2">
      <h2 id={id} className="flex items-center gap-2 text-xl font-semibold">
        {children}
      </h2>
      {aside}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:p-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="space-y-2">
        <div className="h-9 w-48 rounded bg-muted motion-safe:animate-pulse" />
        <div className="h-5 w-80 max-w-full rounded bg-muted motion-safe:animate-pulse" />
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: SKELETON_MODULE_COUNT }, (_, i) => (
          <div key={i} className="h-56 rounded border bg-card motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  );
}

// --- COMPONENT ---

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const response = await fetch('/dashboard/data', {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch dashboard data');
      }

      const result = await response.json();
      setData(result);
    } catch (error) {
      console.error('Error fetching dashboard:', error);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <AppLayout>
        <Head title="Dashboard" />
        <DashboardSkeleton />
      </AppLayout>
    );
  }

  if (!data) {
    return (
      <AppLayout>
        <Head title="Dashboard" />
        <div className="mx-auto flex h-64 max-w-md flex-col items-center justify-center gap-4 text-center" role="alert">
          <p className="text-lg font-semibold">Your dashboard didn't load.</p>
          <p className="text-sm text-muted-foreground">Check your connection and try again. Your progress is safe.</p>
          <Button variant="outline" onClick={fetchDashboardData}>
            <RotateCw aria-hidden="true" /> Try again
          </Button>
        </div>
      </AppLayout>
    );
  }

  const weakQuestionTotal = sumWeakQuestions(data.weak_areas);
  const hiddenWeakAreas = data.weak_areas.length - MAX_WEAK_AREAS_SHOWN;
  const masteredCount = data.modules.filter((m) => m.progress_percent >= MASTERED_PERCENT).length;

  return (
    <AppLayout>
      <Head title="Dashboard" />
      <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:p-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Dashboard</h1>
            <p className="text-muted-foreground">Pick up where you left off.</p>
          </div>
          <div className="flex gap-3">
            <Button asChild variant="outline">
              <Link href="/mastery">
                <TrendingUp aria-hidden="true" /> Mastery
              </Link>
            </Button>
            {/* The resume block below owns the primary action when a draft exists. */}
            <Button asChild variant={data.in_progress_draft ? 'outline' : 'default'}>
              <Link href="/file/upload">
                <Upload aria-hidden="true" /> Upload files
              </Link>
            </Button>
          </div>
        </div>

        {/* Resume In-Progress Quiz */}
        {data.in_progress_draft && (
          <section aria-labelledby="resume-heading" className="margin-rule rounded border bg-card py-5 pr-5 pl-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 id="resume-heading" className="text-sm font-semibold tracking-wider text-muted-foreground uppercase">
                  Unfinished quiz
                </h2>
                <p className="mt-1 text-lg font-semibold">{data.in_progress_draft.title}</p>
              </div>
              <Button asChild>
                <Link href={`/quiz/attempt/${data.in_progress_draft.link_id}`}>
                  Resume quiz <Play aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </section>
        )}

        {/* Weak Areas */}
        {data.weak_areas.length > 0 && (
          <section aria-labelledby="weak-heading" className="space-y-1">
            <SectionHeading
              id="weak-heading"
              aside={
                <span className="text-sm text-muted-foreground tabular-nums">
                  {weakQuestionTotal} {pluralize(weakQuestionTotal, 'question', 'questions')} to review
                </span>
              }
            >
              <AlertTriangle className="size-5 text-warning" aria-hidden="true" /> Review these first
            </SectionHeading>
            <ul className="divide-y">
              {data.weak_areas.slice(0, MAX_WEAK_AREAS_SHOWN).map((area) => (
                <li key={area.module_id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{area.module_name}</p>
                    <p className="truncate text-sm text-muted-foreground">{area.summary || 'General review'}</p>
                  </div>
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {area.weak_question_count} weak
                  </span>
                </li>
              ))}
            </ul>
            {hiddenWeakAreas > 0 && (
              <p className="pt-2 text-sm text-muted-foreground">
                and {hiddenWeakAreas} more {pluralize(hiddenWeakAreas, 'module', 'modules')}
              </p>
            )}
          </section>
        )}

        {/* Modules */}
        <section aria-labelledby="modules-heading" className="space-y-4">
          <SectionHeading
            id="modules-heading"
            aside={
              <span className="text-sm text-muted-foreground tabular-nums">
                {masteredCount} of {data.modules.length} mastered
              </span>
            }
          >
            Modules
          </SectionHeading>

          {data.modules.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded border border-dashed p-5 sm:p-8">
              <Folder className="size-8 text-muted-foreground" aria-hidden="true" />
              <h3 className="text-lg font-semibold">No modules yet</h3>
              <p className="max-w-prose text-muted-foreground">
                A module groups the documents for one subject. Upload a file and put it in a module to start.
              </p>
              <Button asChild>
                <Link href="/file/upload">Upload your first file</Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.modules.map((module) => (
                <Card key={module.id} className="gap-4">
                  <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-lg font-semibold">{module.name}</CardTitle>
                      {module.description && (
                        <CardDescription className="line-clamp-1">{module.description}</CardDescription>
                      )}
                    </div>
                    <ModuleStatus percent={module.progress_percent} />
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <div className="mb-1 flex items-baseline justify-between text-sm">
                        <span className="text-muted-foreground">Mastery</span>
                        <span className="font-semibold tabular-nums">{module.progress_percent}%</span>
                      </div>
                      <div
                        className="h-2 w-full overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-label={`${module.name} mastery`}
                        aria-valuenow={module.progress_percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div className="h-full bg-primary" style={{ width: `${module.progress_percent}%` }} />
                      </div>
                    </div>

                    <dl className="grid grid-cols-2 gap-4 border-y py-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Files</dt>
                        <dd className="font-semibold tabular-nums">{module.file_count}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Last studied</dt>
                        <dd className="font-semibold tabular-nums">{formatDate(module.last_studied_at)}</dd>
                      </div>
                    </dl>

                    <div className="flex flex-col gap-3 sm:flex-row">
                      <Button asChild className="sm:flex-1">
                        <Link href="/study-buddy">
                          <Play aria-hidden="true" /> Continue studying
                        </Link>
                      </Button>
                      <Button asChild variant="outline" className="sm:flex-1">
                        <Link href="/file/show">View files</Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Recent Attempts */}
        <section aria-labelledby="attempts-heading" className="space-y-1">
          <SectionHeading
            id="attempts-heading"
            aside={
              data.recent_attempts.length > 0 ? (
                <Button asChild variant="link" size="sm">
                  <Link href="/quiz/attempts">View all</Link>
                </Button>
              ) : undefined
            }
          >
            Recent attempts
          </SectionHeading>

          {data.recent_attempts.length === 0 ? (
            <p className="py-6 text-muted-foreground">No attempts yet. Finish a quiz and it will be listed here.</p>
          ) : (
            <ul className="divide-y">
              {data.recent_attempts.map((attempt) => (
                <li key={attempt.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <Link href={`/attempts/${attempt.id}`} className="font-medium underline-offset-4 hover:underline">
                      {attempt.quiz_title}
                    </Link>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {attempt.submitted_at ? formatDate(attempt.submitted_at) : 'In progress'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm text-muted-foreground capitalize">{attempt.status}</p>
                    {attempt.total_score !== null && attempt.total_score !== undefined && (
                      <p className="font-semibold tabular-nums">{attempt.total_score}%</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
