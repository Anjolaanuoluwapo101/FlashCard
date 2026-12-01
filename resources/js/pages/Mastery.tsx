import { useState, useEffect } from 'react';
import { Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, AlertTriangle, Target, Loader2, Activity, Flame } from 'lucide-react';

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

const HEAT_STYLES: Record<HeatmapRow['heat'], string> = {
  critical: 'bg-red-100 border-red-300 text-red-800',
  weak: 'bg-amber-100 border-amber-300 text-amber-800',
  fair: 'bg-blue-50 border-blue-200 text-blue-800',
  strong: 'bg-emerald-50 border-emerald-200 text-emerald-800',
};

const HEAT_LABELS: Record<HeatmapRow['heat'], string> = {
  critical: 'Critical',
  weak: 'Weak',
  fair: 'Fair',
  strong: 'Strong',
};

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
      <AppLayout breadcrumbs={[{ title: 'Mastery', href: '/mastery' }]}>
        <Head title="Mastery Progress" />
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  if (!data) {
    return (
      <AppLayout breadcrumbs={[{ title: 'Mastery', href: '/mastery' }]}>
        <Head title="Mastery Progress" />
        <div className="flex items-center justify-center h-64 text-red-600 font-bold">
          Failed to load mastery data
          <button type="button" onClick={loadMastery} className="ml-4 text-sm underline">Retry</button>
        </div>
      </AppLayout>
    );
  }

  const { series, total_mastered, total_questions, overall_percent } = data.trend;

  return (
    <AppLayout breadcrumbs={[{ title: 'Mastery', href: '/mastery' }]}>
      <Head title="Mastery Progress" />
      <div className="max-w-7xl mx-auto p-8 space-y-10">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary rounded-xl shadow-lg">
              <TrendingUp className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-slate-800 tracking-tight">Mastery Progress</h1>
              <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">
                Track improvement and find what to study next
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Link href="/study-buddy">
              <Button className="bg-primary hover:bg-primary/90 text-white font-bold">
                <Target className="w-4 h-4 mr-2" /> Drill Weak Areas
              </Button>
            </Link>
          </div>
        </header>

        {/* Overall summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-6 text-center">
              <div className="text-4xl font-black text-primary">{overall_percent}%</div>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Overall Mastery</p>
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-6 text-center">
              <div className="text-4xl font-black text-emerald-600">{total_mastered}</div>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Questions Mastered</p>
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-6 text-center">
              <div className="text-4xl font-black text-slate-800">{total_questions}</div>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Total Questions</p>
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-6 text-center">
              <div className="text-4xl font-black text-amber-600">{data.weak_areas.length}</div>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Weak Modules</p>
            </CardContent>
          </Card>
        </div>

        {/* Mastery trend chart */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary" />
              Mastery Trend (Last 30 Days)
            </CardTitle>
            <CardDescription>Cumulative questions mastered per day</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart series={series} />
          </CardContent>
        </Card>

        {/* Weak-area heatmap */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Flame className="w-5 h-5 text-red-500" />
              Weak-Area Heatmap
            </CardTitle>
            <CardDescription>Per-section breakdown — hottest rows need attention first</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100">
              {data.heatmap.length === 0 ? (
                <div className="p-12 text-center">
                  <AlertTriangle className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                  <p className="text-slate-400 font-medium italic">No chunks with questions yet.</p>
                </div>
              ) : (
                data.heatmap.map(row => (
                  <div key={`${row.chunk_id}`} className="p-4 flex items-center gap-4 hover:bg-slate-50 transition-colors">
                    <div className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center font-black text-xs ${HEAT_STYLES[row.heat]}`}>
                      {row.mastery_percent}%
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-slate-700 truncate text-sm">
                        {row.summary || `Section ${row.chunk_id}`}
                      </p>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                        {row.module_name} • {row.total_questions} questions
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {row.struggling_questions > 0 && (
                        <Badge className="bg-red-50 text-red-700 border-red-200 font-bold text-[10px] uppercase tracking-widest">
                          {row.struggling_questions} struggling
                        </Badge>
                      )}
                      <Badge className={`font-bold text-[10px] uppercase tracking-widest border ${HEAT_STYLES[row.heat]}`}>
                        {HEAT_LABELS[row.heat]}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Module breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.modules.map(mod => (
            <Card key={mod.module_id} className="border-slate-200 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-800">{mod.module_name}</CardTitle>
                <CardDescription className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  {mod.file_count} file(s)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="text-slate-500">Mastery</span>
                  <span className="text-slate-800">{mod.mastery_percent}%</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden mb-4">
                  <div
                    className={`h-full transition-all duration-500 ${mod.mastery_percent >= 70 ? 'bg-emerald-500' : mod.mastery_percent >= 40 ? 'bg-amber-500' : 'bg-red-500'}`}
                    style={{ width: `${mod.mastery_percent}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-slate-50 rounded-lg p-2">
                    <p className="text-sm font-bold text-slate-800">{mod.total_questions}</p>
                    <p className="text-[9px] font-bold text-slate-500 uppercase">Total</p>
                  </div>
                  <div className="bg-emerald-50 rounded-lg p-2">
                    <p className="text-sm font-bold text-emerald-700">{mod.mastered_questions}</p>
                    <p className="text-[9px] font-bold text-emerald-600 uppercase">Mastered</p>
                  </div>
                  <div className="bg-amber-50 rounded-lg p-2">
                    <p className="text-sm font-bold text-amber-700">{mod.struggling_questions}</p>
                    <p className="text-[9px] font-bold text-amber-600 uppercase">Struggling</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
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
  const areaPath = points.length
    ? `${path} L ${points[points.length - 1].x.toFixed(1)} ${(padding.top + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padding.top + innerH).toFixed(1)} Z`
    : '';

  // Show at most ~6 x-axis labels so they stay legible
  const labelEvery = Math.max(1, Math.ceil(series.length / 6));

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Mastery trend chart">
        {/* horizontal gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map(ratio => {
          const y = padding.top + innerH - ratio * innerH;
          const value = Math.round(maxValue * ratio);
          return (
            <g key={ratio}>
              <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} className="stroke-slate-100" strokeWidth={1} />
              <text x={padding.left - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px] font-bold">
                {value}
              </text>
            </g>
          );
        })}

        {/* mastery area + line */}
        {areaPath && <path d={areaPath} className="fill-primary/10" />}
        {path && <path d={path} className="stroke-primary" strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />}

        {/* data points */}
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={3} className="fill-primary" />
        ))}

        {/* x axis labels */}
        {series.map((point, i) =>
          i % labelEvery === 0 ? (
            <text
              key={point.date}
              x={points[i].x}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-400 text-[9px] font-bold"
            >
              {point.date.slice(5)}
            </text>
          ) : null
        )}
      </svg>
    </div>
  );
}