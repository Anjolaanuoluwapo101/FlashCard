import { useState, useEffect } from 'react';
import { Link, Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, Target } from 'lucide-react';

const STRONG_PERCENT = 70;
const FAIR_PERCENT = 40;
const MAX_X_AXIS_LABELS = 6;
const SKELETON_ROW_COUNT = 4;

interface ModuleProgress {
  module_id: number;
  module_name: string;
  file_count: number;
  total_questions: number;
  mastered_questions: number;
  struggling_questions: number;
  mastery_percent: number;
}

interface TrendPoint {
  date: string;
  mastered_cumulative: number;
  avg_score: number | null;
}

interface Trend {
  series: TrendPoint[];
  total_questions: number;
  total_mastered: number;
  overall_percent: number;
}

interface HeatmapRow {
  module_id: number;
  module_name: string;
  chunk_id: number;
  summary: string | null;
  total_questions: number;
  mastered_questions: number;
  struggling_questions: number;
  mastery_percent: number;
  heat: 'critical' | 'weak' | 'fair' | 'strong';
}

interface WeakArea {
  module_id: number;
  module_name: string;
  chunk_id: number | null;
  summary: string | null;
  weak_question_count: number;
}

interface MasteryData {
  modules: ModuleProgress[];
  trend: Trend;
  heatmap: HeatmapRow[];
  weak_areas: WeakArea[];
}

// Heat is always shown as a word too, so these colours only reinforce it.
const HEAT_BAR: Record<HeatmapRow['heat'], string> = {
  critical: 'bg-destructive',
  weak: 'bg-warning',
  fair: 'bg-muted-foreground',
  strong: 'bg-success',
};

const HEAT_LABELS: Record<HeatmapRow['heat'], string> = {
  critical: 'Critical',
  weak: 'Weak',
  fair: 'Fair',
  strong: 'Strong',
};

const barColorFor = (percent: number): string =>
  percent >= STRONG_PERCENT ? 'bg-success' : percent >= FAIR_PERCENT ? 'bg-warning' : 'bg-destructive';

const pluralize = (count: number, singular: string, plural = `${singular}s`): string =>
  `${count} ${count === 1 ? singular : plural}`;

const BREADCRUMBS = [{ title: 'Mastery', href: '/mastery' }];

function MasteryBar({ percent, className }: { percent: number; className: string }) {
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Mastery"
    >
      <div className={`h-full ${className}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

function SectionHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="space-y-1 border-b pb-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {hint && <p className="text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function Mastery() {
  const [data, setData] = useState<MasteryData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMastery = () => {
    setLoading(true);
    fetch('/mastery/data', {
      headers: { Accept: 'application/json' },
      credentials: 'include',
    })
      .then(res => {
        if (!res.ok) throw new Error('Failed to load mastery data');
        return res.json();
      })
      .then(setData)
      .catch(err => {
        console.error(err);
        setData(null);
      })
      .finally(() => setLoading(false));
  };

  useEffect(loadMastery, []);

  if (loading) {
    return (
      <AppLayout breadcrumbs={BREADCRUMBS}>
        <Head title="Mastery Progress" />
        <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:p-8" aria-busy="true" aria-label="Loading mastery">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-20 w-full" />
          <div className="divide-y border-y">
            {Array.from({ length: SKELETON_ROW_COUNT }, (_, i) => (
              <Skeleton key={i} className="my-3 h-10 w-full" />
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!data) {
    return (
      <AppLayout breadcrumbs={BREADCRUMBS}>
        <Head title="Mastery Progress" />
        <div className="mx-auto max-w-5xl px-4 py-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 rounded border border-destructive/50 bg-card p-4" role="alert">
            <p className="flex items-center gap-2">
              <AlertCircle className="size-5 shrink-0 text-destructive" aria-hidden="true" />
              Couldn't load your mastery data.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={loadMastery}>
              Try again
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  const { series, total_mastered, total_questions, overall_percent } = data.trend;

  return (
    <AppLayout breadcrumbs={BREADCRUMBS}>
      <Head title="Mastery Progress" />
      <div className="mx-auto max-w-5xl space-y-10 px-4 py-6 sm:p-8">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold sm:text-3xl">Mastery</h1>
            <p className="max-w-prose text-muted-foreground">
              See how you're improving and what to study next.
            </p>
          </div>
          <Button asChild size="lg">
            <Link href="/study-buddy">
              <Target aria-hidden="true" /> Drill weak areas
            </Link>
          </Button>
        </header>

        {/* Overall summary: figures read as a row, not four cards */}
        <dl className="grid grid-cols-2 gap-y-6 md:grid-cols-4">
          <div className="margin-rule pl-4">
            <dt className="text-sm text-muted-foreground">Overall mastery</dt>
            <dd className="text-3xl font-semibold tabular-nums sm:text-4xl">{overall_percent}%</dd>
          </div>
          <div className="border-l pl-4">
            <dt className="text-sm text-muted-foreground">Mastered</dt>
            <dd className="text-3xl font-semibold tabular-nums sm:text-4xl">{total_mastered}</dd>
          </div>
          <div className="border-l pl-4">
            <dt className="text-sm text-muted-foreground">Total questions</dt>
            <dd className="text-3xl font-semibold tabular-nums sm:text-4xl">{total_questions}</dd>
          </div>
          <div className="border-l pl-4">
            <dt className="text-sm text-muted-foreground">Modules needing work</dt>
            <dd className="text-3xl font-semibold tabular-nums sm:text-4xl">{data.weak_areas.length}</dd>
          </div>
        </dl>

        {/* Mastery trend chart */}
        <section className="space-y-4">
          <SectionHeading title="Trend, last 30 days" hint="Questions mastered so far, per day." />
          {series.length === 0 ? (
            <p className="text-muted-foreground">Answer a few questions and your trend will appear here.</p>
          ) : (
            <TrendChart series={series} />
          )}
        </section>

        {/* Weak-area heatmap */}
        <section className="space-y-2">
          <SectionHeading title="Sections by strength" hint="Weakest sections are listed first." />
          {data.heatmap.length === 0 ? (
            <p className="py-6 text-muted-foreground">No sections with questions yet.</p>
          ) : (
            <ul className="divide-y">
              {data.heatmap.map(row => (
                <li key={row.chunk_id} className="grid grid-cols-[3.5rem_1fr] items-center gap-x-4 gap-y-2 py-4 sm:grid-cols-[3.5rem_1fr_auto]">
                  <p className="text-xl font-semibold tabular-nums">{row.mastery_percent}%</p>
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-medium">{row.summary || `Section ${row.chunk_id}`}</p>
                    <p className="text-sm text-muted-foreground">
                      {row.module_name} · {pluralize(row.total_questions, 'question')}
                      {row.struggling_questions > 0 && ` · ${row.struggling_questions} struggling`}
                    </p>
                  </div>
                  <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                    <span className={`size-2 rounded-full ${HEAT_BAR[row.heat]}`} aria-hidden="true" />
                    <span className={`text-sm font-medium ${row.heat === 'critical' ? 'text-destructive' : ''}`}>
                      {HEAT_LABELS[row.heat]}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Module breakdown */}
        <section className="space-y-2">
          <SectionHeading title="By module" />
          {data.modules.length === 0 ? (
            <p className="py-6 text-muted-foreground">No modules yet.</p>
          ) : (
            <ul className="divide-y">
              {data.modules.map(mod => (
                <li key={mod.module_id} className="space-y-3 py-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <p className="font-semibold">{mod.module_name}</p>
                      <p className="text-sm text-muted-foreground">{pluralize(mod.file_count, 'file')}</p>
                    </div>
                    <p className="text-2xl font-semibold tabular-nums">{mod.mastery_percent}%</p>
                  </div>
                  <MasteryBar percent={mod.mastery_percent} className={barColorFor(mod.mastery_percent)} />
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {mod.mastered_questions} mastered · {mod.struggling_questions} struggling · {mod.total_questions} total
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppLayout>
  );
}

/** Lightweight inline SVG line chart — no chart dependency required. */
function TrendChart({ series }: { series: TrendPoint[] }) {
  const width = 720;
  const height = 220;
  const padding = { top: 16, right: 16, bottom: 28, left: 36 };

  const values = series.map(p => p.mastered_cumulative);
  const maxValue = Math.max(1, ...values);

  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const points = series.map((point, index) => {
    const x = padding.left + (innerW * index) / Math.max(series.length - 1, 1);
    const y = padding.top + innerH - (point.mastered_cumulative / maxValue) * innerH;
    return { x, y };
  });

  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  // Show at most ~6 x-axis labels so they stay legible
  const labelEvery = Math.max(1, Math.ceil(series.length / MAX_X_AXIS_LABELS));
  const first = values[0] ?? 0;
  const last = values[values.length - 1] ?? 0;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full min-w-[32rem]"
        role="img"
        aria-label={`Questions mastered rose from ${first} to ${last} over ${series.length} days`}
      >
        {/* horizontal gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map(ratio => {
          const y = padding.top + innerH - ratio * innerH;
          const value = Math.round(maxValue * ratio);
          return (
            <g key={ratio}>
              <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} className="stroke-border" strokeWidth={1} />
              <text x={padding.left - 8} y={y + 4} textAnchor="end" className="fill-muted-foreground text-[11px]">
                {value}
              </text>
            </g>
          );
        })}

        {path && <path d={path} className="stroke-primary" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />}

        {/* Only the latest point is marked: it is the number that matters */}
        {points.length > 0 && (
          <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r={4} className="fill-primary" />
        )}

        {/* x axis labels */}
        {series.map((point, i) =>
          i % labelEvery === 0 ? (
            <text
              key={point.date}
              x={points[i].x}
              y={height - 8}
              textAnchor="middle"
              className="fill-muted-foreground text-[11px]"
            >
              {point.date.slice(5)}
            </text>
          ) : null
        )}
      </svg>
    </div>
  );
}
