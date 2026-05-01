import { Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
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
  submitted_at: string;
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
      <div className="max-w-7xl mx-auto p-6 space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <div className="flex gap-3">
            <Link href="/files">
              <Button className="bg-blue-600 hover:bg-blue-700">Upload Files</Button>
            </Link>
            <Link href="/quizzes">
              <Button className="bg-green-600 hover:bg-green-700">Create Quiz</Button>
            </Link>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Quizzes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data.stats.quizzes_created}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Attempted</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data.stats.quizzes_attempted}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data.stats.quizzes_completed}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data.stats.in_progress}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Files Uploaded</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data.stats.total_files}</div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Items Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recently Created Quizzes */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Recent Quizzes</CardTitle>
              <CardDescription>Your latest created quizzes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.recent_quizzes.length === 0 ? (
                <p className="text-gray-500 text-sm">No quizzes created yet</p>
              ) : (
                data.recent_quizzes.slice(0, 5).map((quiz) => (
                  <div key={quiz.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <Link href={`/quiz/attempt/${quiz.link_id}`} className="font-medium hover:text-blue-600">
                        {quiz.title}
                      </Link>
                      <p className="text-xs text-gray-500">
                        {quiz.question_format} • {quiz.time_limit ? `${quiz.time_limit} min` : 'No limit'}
                      </p>
                    </div>
                    <Link href="/quizzes">
                      <Button variant="outline" size="sm">View</Button>
                    </Link>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Recent Quiz Attempts */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Recent Attempts</CardTitle>
              <CardDescription>Your latest quiz submissions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.recent_attempts.length === 0 ? (
                <p className="text-gray-500 text-sm">No quiz attempts yet</p>
              ) : (
                data.recent_attempts.map((attempt) => (
                  <div key={attempt.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{attempt.quiz_title}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(attempt.submitted_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      attempt.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {attempt.status}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Recent Files */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Recent Files</CardTitle>
              <CardDescription>Your latest uploaded files</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.recent_files.length === 0 ? (
                <p className="text-gray-500 text-sm">No files uploaded yet</p>
              ) : (
                data.recent_files.slice(0, 5).map((file) => (
                  <div key={file.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{file.filename}</p>
                      <p className="text-xs text-gray-500">
                        {file.file_type} • {new Date(file.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="mt-8">
          <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/files">
              <Card className="hover:bg-gray-50 cursor-pointer">
                <CardContent className="p-6">
                  <h3 className="font-semibold mb-2">Upload Files</h3>
                  <p className="text-sm text-gray-600">Add new documents to create quizzes from</p>
                </CardContent>
              </Card>
            </Link>

            <Link href="/quizzes">
              <Card className="hover:bg-gray-50 cursor-pointer">
                <CardContent className="p-6">
                  <h3 className="font-semibold mb-2">Create Quiz</h3>
                  <p className="text-sm text-gray-600">Generate quizzes from your uploaded files</p>
                </CardContent>
              </Card>
            </Link>

            <Link href={data.recent_attempts.length > 0 ? '/study-history' : '#'}>
              <Card className={`${data.recent_attempts.length > 0 ? 'hover:bg-gray-50 cursor-pointer' : 'opacity-50'}`}>
                <CardContent className="p-6">
                  <h3 className="font-semibold mb-2">View Study History</h3>
                  <p className="text-sm text-gray-600">See all your quiz attempts and progress</p>
                </CardContent>
              </Card>
            </Link>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
