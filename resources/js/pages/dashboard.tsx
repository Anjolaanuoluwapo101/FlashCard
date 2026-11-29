import { Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';
import { useState, useEffect } from 'react';

interface DashboardQuiz {
  id: number;
  title: string;
  link_id: string;
  created_at: string;
  question_format: string;
  time_limit?: number;
}

interface QuizAttemptItem {
  id: number;
  quiz_title: string;
  submitted_at: string | null;
  status: string;
}

interface RecentFile {
  id: number;
  filename: string;
  created_at: string;
  file_type: string;
}

interface DashboardData {
  stats: {
    quizzes_created: number;
    quizzes_attempted: number;
    quizzes_completed: number;
    in_progress: number;
    total_files: number;
  };
  recent_quizzes: DashboardQuiz[];
  recent_attempts: QuizAttemptItem[];
  recent_files: RecentFile[];
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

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
      <div className="max-w-7xl mx-auto p-8 space-y-10">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Dashboard</h1>
          <div className="flex gap-3">
            <Link href="/file/upload" >
              <Button className="bg-primary hover:bg-primary/90 text-white font-bold shadow-sm">
                Upload Files
              </Button>
            </Link>
            <Link href="/file/show" >
              <Button className="bg-lime-600 hover:bg-lime-700 text-white font-bold shadow-sm">
                Create Quiz
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Quizzes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black text-slate-800">{data.stats.quizzes_created}</div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Attempted</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black text-slate-800">{data.stats.quizzes_attempted}</div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black text-slate-800">{data.stats.quizzes_completed}</div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">In Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black text-slate-800">{data.stats.in_progress}</div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Files Uploaded</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black text-slate-800">{data.stats.total_files}</div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Items Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Recently Created Quizzes */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <CardTitle className="text-lg font-bold text-slate-800">Recent Quizzes</CardTitle>
              <CardDescription className="text-slate-500">Your latest created quizzes</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {data.recent_quizzes.length === 0 ? (
                  <p className="p-6 text-slate-400 text-sm italic text-center">No quizzes created yet</p>
                ) : (
                  data.recent_quizzes.slice(0, 5).map((quiz) => (
                    <div key={quiz.id} className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors">
                      <div>
                        <Link href={`/quiz/attempt/${quiz.link_id}`}  className="font-bold text-slate-700 hover:text-primary">
                          {quiz.title}
                        </Link>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                          {quiz.question_format} • {quiz.time_limit ? `${quiz.time_limit} min` : 'No limit'}
                        </p>
                      </div>
                      <Link href="/quiz/list" >
                        <Button variant="ghost" size="sm" className="text-primary font-bold hover:bg-blue-50">View</Button>
                      </Link>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Recent Quiz Attempts */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <CardTitle className="text-lg font-bold text-slate-800">Recent Attempts</CardTitle>
              <CardDescription className="text-slate-500">Your latest quiz submissions</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {data.recent_attempts.length === 0 ? (
                  <p className="p-6 text-slate-400 text-sm italic text-center">No quiz attempts yet</p>
                ) : (
                  data.recent_attempts.map((attempt) => (
                    <div key={attempt.id} className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors">
                      <div>
                        <p className="font-bold text-slate-700">{attempt.quiz_title}</p>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                          {attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleDateString() : 'In progress'}
                        </p>
                      </div>
                      <Badge variant="outline" className={`font-bold uppercase text-[10px] ${
                        attempt.status === 'completed' ? 'bg-lime-50 text-lime-700 border-lime-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                        {attempt.status}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Recent Files */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <CardTitle className="text-lg font-bold text-slate-800">Recent Files</CardTitle>
              <CardDescription className="text-slate-500">Your latest uploaded files</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {data.recent_files.length === 0 ? (
                  <p className="p-6 text-slate-400 text-sm italic text-center">No files uploaded yet</p>
                ) : (
                  data.recent_files.slice(0, 5).map((file) => (
                    <div key={file.id} className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors">
                      <div>
                        <p className="font-bold text-slate-700">{file.filename}</p>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                          {file.file_type.split('\\').pop()} • {new Date(file.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="mt-12">
          <h2 className="text-xl font-bold text-slate-800 mb-6">Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Link href="/file/upload" >
              <Card className="hover:bg-blue-50/50 cursor-pointer border-slate-200 shadow-sm transition-all hover:border-blue-300 group">
                <CardContent className="p-8 text-center">
                  <h3 className="font-bold text-slate-800 mb-2 group-hover:text-primary transition-colors">Upload Files</h3>
                  <p className="text-sm text-slate-500">Add new documents to create quizzes from</p>
                </CardContent>
              </Card>
            </Link>

            <Link href="/file/show" >
              <Card className="hover:bg-lime-50/50 cursor-pointer border-slate-200 shadow-sm transition-all hover:border-lime-300 group">
                <CardContent className="p-8 text-center">
                  <h3 className="font-bold text-slate-800 mb-2 group-hover:text-lime-700 transition-colors">Create Quiz</h3>
                  <p className="text-sm text-slate-500">Generate quizzes from your uploaded files</p>
                </CardContent>
              </Card>
            </Link>

            <Link href={data.recent_attempts.length > 0 ? '/quiz/attempts' : '#'} >
              <Card className={`${data.recent_attempts.length > 0 ? 'hover:bg-slate-100/50 cursor-pointer' : 'opacity-50'} border-slate-200 shadow-sm transition-all`}>
                <CardContent className="p-8 text-center">
                  <h3 className="font-bold text-slate-800 mb-2">View History</h3>
                  <p className="text-sm text-slate-500">See all your quiz attempts and progress</p>
                </CardContent>
              </Card>
            </Link>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
