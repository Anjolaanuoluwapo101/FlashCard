import { Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';
import { useState, useEffect } from 'react';
import {
  Play,
  Clock,
  AlertTriangle,
  TrendingUp,
  Folder,
  Activity,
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

// --- COMPONENT ---

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/dashboard/data', {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch dashboard data');
      }

      const result = await response.json();
      setData(result);
    } catch (error) {
      console.error('Error fetching dashboard:', error);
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
        <div className="flex items-center justify-center h-64">
          <div className="text-lg">Loading dashboard...</div>
        </div>
      </AppLayout>
    );
  }

  if (!data) {
    return (
      <AppLayout>
        <Head title="Dashboard" />
        <div className="flex items-center justify-center h-64">
          <div className="text-lg text-red-600">Failed to load dashboard data</div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <Head title="Dashboard" />
      <div className="max-w-7xl mx-auto p-6 space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Dashboard</h1>
            <p className="text-slate-500">
              Your study command center — pick up where you left off.
            </p>
          </div>
          <div className="flex gap-3">
            <Link href="/mastery" className="border-2 border-slate-200 text-slate-700 hover:border-primary hover:text-primary font-bold px-6 py-3 rounded-xl shadow-sm transition-colors flex items-center gap-2">
              <TrendingUp className="w-4 h-4" /> Mastery
            </Link>
            <Link href="/file/upload" className="bg-primary hover:bg-primary/90 text-white font-bold px-6 py-3 rounded-xl shadow-sm">
              Upload New Files
            </Link>
          </div>
        </div>

        {/* Resume In-Progress Quiz */}
        {data.in_progress_draft && (
          <Card className="border-amber-200 bg-amber-50 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-lg font-bold text-amber-900 flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Resume Your Quiz
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-700">{data.in_progress_draft.title}</p>
                  <p className="text-xs text-slate-500">You have an unfinished attempt — continue where you left off.</p>
                </div>
                <Button
                  asChild
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-6 py-2.5 rounded-lg shadow-md"
                >
                  <Link href={`/quiz/attempt/${data.in_progress_draft.link_id}`}>
                    Resume Quiz <Play className="w-4 h-4 ml-2" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Weak Areas */}
        {data.weak_areas.length > 0 && (
          <Card className="border-red-200 bg-red-50 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-lg font-bold text-red-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Weak Areas — Review These First
              </CardTitle>
              <Badge className="bg-red-100 text-red-700 text-[10px] font-bold uppercase tracking-widest px-2 py-1">
                {data.weak_areas.reduce((sum, w) => sum + w.weak_question_count, 0)} questions
              </Badge>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-3">
                {data.weak_areas.slice(0, 3).map((area) => (
                  <div key={area.module_id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-slate-100">
                    <div className="flex-1">
                      <p className="text-sm font-bold text-slate-700">{area.module_name}</p>
                      <p className="text-xs text-slate-500">{area.summary || 'General review'}</p>
                    </div>
                    <Badge className="bg-red-100 text-red-700 font-bold text-xs px-2 py-1">
                      {area.weak_question_count} weak
                    </Badge>
                  </div>
                ))}
                {data.weak_areas.length > 3 && (
                  <div className="text-center pt-3">
                    <Button variant="outline" size="sm" className="text-red-600 hover:bg-red-50 text-xs px-3 py-1.5">
                      View All Weak Areas
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Module Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.modules.length === 0 ? (
            <div className="col-span-3 bg-slate-50 rounded-2xl p-12 text-center border border-dashed border-slate-200">
              <Folder className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-800 mb-2">No modules yet</h3>
              <p className="text-slate-500 mb-4">Create your first module to organize your study materials.</p>
              <Button asChild className="bg-primary hover:bg-primary/90 text-white">
                <Link href="/file/upload">Upload Your First File</Link>
              </Button>
            </div>
          ) : (
            data.modules.map((module) => {
              const isCompleted = module.progress_percent >= 100;
              const isActive = module.progress_percent > 0 && module.progress_percent < 100;

              return (
                <Card key={module.id} className="border-slate-200 shadow-sm hover:shadow-md transition-all group hover:border-primary/50">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                    <div className="flex-1">
                      <CardTitle className="text-lg font-bold text-slate-800 group-hover:text-primary transition-colors">
                        {module.name}
                      </CardTitle>
                      {module.description && (
                        <CardDescription className="text-slate-500 text-sm line-clamp-1">{module.description}</CardDescription>
                      )}
                    </div>
                    <Badge
                      variant={isCompleted ? 'default' : isActive ? 'default' : 'outline'}
                      className={`font-bold uppercase text-[10px] tracking-widest px-2.5 py-1 ${
                        isCompleted ? 'bg-emerald-100 text-emerald-700 border-emerald-200' :
                        isActive ? 'bg-blue-50 text-blue-700 border-blue-200' :
                        'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {isCompleted ? 'Mastered' : isActive ? 'In Progress' : 'Not Started'}
                    </Badge>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {/* Progress Bar */}
                    <div className="space-y-3 mb-4">
                      <div className="flex items-center justify-between text-xs font-bold mb-1">
                        <span className="text-slate-500">Mastery</span>
                        <span className="text-slate-800">{module.progress_percent}%</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary transition-all duration-500"
                          style={{ width: `${module.progress_percent}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Module Stats */}
                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <div className="bg-slate-50 rounded-lg p-3">
                        <p className="text-[10px] font-bold uppercase text-slate-500">Files</p>
                        <p className="text-sm font-bold text-slate-800">{module.file_count}</p>
                      </div>
                      <div className="bg-slate-50 rounded-lg p-3">
                        <p className="text-[10px] font-bold uppercase text-slate-500">Last Studied</p>
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {module.last_studied_at ? new Date(module.last_studied_at).toLocaleDateString() : '—'}
                        </p>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row gap-3">
                      <Button
                        asChild
                        className="w-full sm:flex-1 bg-primary hover:bg-primary/90 text-white font-bold text-xs h-11 px-4"
                      >
                        <Link href={`/study-buddy`}>
                          <Play className="w-4 h-4 mr-2" /> Continue Studying
                        </Link>
                      </Button>
                      <Button
                        asChild
                        variant="outline"
                        className="w-full sm:flex-1 border-slate-200 text-slate-600 font-bold text-xs h-11 px-4 hover:bg-slate-50"
                      >
                        <Link href={`/file/show`}>View Files</Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {/* Recent Attempts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Attempts Card */}
          <Card className="border-slate-200 shadow-sm lg:col-span-2">
            <CardHeader className="flex items-center justify-between space-y-0 pb-4">
              <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Recent Attempts
              </CardTitle>
              {data.recent_attempts.length > 0 && (
                <Button asChild variant="outline" size="sm" className="text-slate-600 hover:bg-slate-50 text-xs px-3 py-1.5">
                  <Link href="/quiz/attempts">View All</Link>
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {data.recent_attempts.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-slate-400 text-sm italic">No quiz attempts yet.</p>
                  </div>
                ) : (
                  data.recent_attempts.map((attempt) => (
                    <div key={attempt.id} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                      <div className="flex-1">
                        <Link href={`/attempts/${attempt.id}`} className="font-bold text-slate-700 hover:text-primary">
                          {attempt.quiz_title}
                        </Link>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                          {attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleDateString() : 'In progress'}
                        </p>
                      </div>
                      <div className="text-right">
                      <Badge
                        variant={attempt.status === 'submitted' ? 'default' : 'outline'}
                        className="font-bold uppercase text-[10px] tracking-widest px-2 py-1"
                      >
                          {attempt.status.charAt(0).toUpperCase() + attempt.status.slice(1)}
                        </Badge>
                        {attempt.total_score !== null && attempt.total_score !== undefined && (
                          <div className="mt-1 text-xs font-bold text-slate-800">
                            Score: {attempt.total_score}%
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card className="border-slate-200 shadow-sm lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-lg font-bold text-slate-800">Quick Stats</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <span className="text-slate-500 font-bold text-xs uppercase">Modules</span>
                <span className="text-lg font-bold text-slate-800">{data.modules.length}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <span className="text-slate-500 font-bold text-xs uppercase">Mastered</span>
                <span className="text-lg font-bold text-emerald-700">
                  {data.modules.filter((m) => m.progress_percent >= 100).length}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <span className="text-slate-500 font-bold text-xs uppercase">Weak Areas</span>
                <span className="text-lg font-bold text-red-700">
                  {data.weak_areas.reduce((sum, w) => sum + w.weak_question_count, 0)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
