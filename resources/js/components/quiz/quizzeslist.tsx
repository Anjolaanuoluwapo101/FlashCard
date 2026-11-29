import React, { useEffect, useState } from 'react';
import { router, Link } from '@inertiajs/react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Play, Settings, Eye, Trash2, Calendar, Clock, Layers, Loader2, Lock, History as HistoryIcon, AlertCircle } from 'lucide-react';

interface quiz {
  id: number;
  title: string;
  description?: string;
  link_id: string;
  created_at: string;
  time_limit?: number;
  start_time?: string;
  end_time?: string;
  question_format?: string;
  availability_status: 'active' | 'scheduled' | 'expired';
  requires_passcode: boolean;
  is_attempted: boolean;
  attempt_id?: number;
  has_draft: boolean;
}

interface ProgressUpdate {
  processed: number;
  total: number;
  chunk_id_just_processed: number;
  status: string;
}

export default function QuizzesList() {
  const [quizzes, setQuizzes] = useState<quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [progressMap, setProgressMap] = useState<{ [key: string]: ProgressUpdate[] }>({});
  const [doneMap, setDoneMap] = useState<{ [key: string]: boolean }>({});
  const [errorMap, setErrorMap] = useState<{ [key: string]: string | null }>({});
  const [generatingQuizLinkId, setGeneratingQuizLinkId] = useState<string | null>(null);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState<quiz | null>(null);

  useEffect(() => {
    const fetchQuizzes = async () => {
      try {
        const response = await fetch(route('quiz.getAll'), {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          },
          credentials: 'include',
        });
        if (!response.ok) {
          throw new Error('Failed to fetch quizzes');
        }
        const data = await response.json();
        setQuizzes(data.quizzes);
      } catch (error) {
        console.error('Error fetching quizzes:', error);
        setError('Failed to load quizzes. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchQuizzes();
  }, []);

  const handleGenerate = (quiz: quiz) => {
    if (!confirm('Are you sure you want to generate questions for this quiz?')) return;
    setGeneratingQuizLinkId(quiz.link_id);
    setProgressMap((prev) => ({ ...prev, [quiz.link_id]: [] }));
    setDoneMap((prev) => ({ ...prev, [quiz.link_id]: false }));
    setErrorMap((prev) => ({ ...prev, [quiz.link_id]: null }));

    (async () => {
      try {
        const response = await fetch(`/quiz/generate/questions/${quiz.link_id}`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          },
          credentials: 'include',
        });
        if (!response.body) {
          setErrorMap((prev) => ({ ...prev, [quiz.link_id]: 'No response body' }));
          setGeneratingQuizLinkId(null);
          return;
        }

        const reader = response.body.getReader();
        let buffer = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += new TextDecoder().decode(value);
          let lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const json = JSON.parse(line);
              if (json.progress) {
                setProgressMap((prev) => ({ ...prev, [quiz.link_id]: json.progress }));
                const last = json.progress[json.progress.length - 1];
                if (last && last.processed === last.total) {
                  setDoneMap((prev) => ({ ...prev, [quiz.link_id]: true }));
                  setGeneratingQuizLinkId(null);
                }
              }
              if (json.message) {
                setDoneMap((prev) => ({ ...prev, [quiz.link_id]: true }));
                setGeneratingQuizLinkId(null);
              }
            } catch (e) {}
          }
        }
      } catch (err: any) {
        setErrorMap((prev) => ({ ...prev, [quiz.link_id]: 'Error: ' + (err?.message || 'Unknown error') }));
        setGeneratingQuizLinkId(null);
      }
    })();
  };

  const handleViewMeta = (quiz: quiz) => {
    setSelectedQuiz(quiz);
    setMetaModalOpen(true);
  };

  const handleOpenQuiz = (quiz: quiz) => {
    router.get(`/quiz/attempt/${quiz.link_id}`);
  };

  if (loading) {
    return (
        <div className="flex flex-col items-center justify-center p-12 space-y-4">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <p className="text-slate-500 font-medium">Loading your quizzes...</p>
        </div>
    );
  }

  if (error) {
    return (
        <div className="p-8 bg-red-50 border border-red-100 rounded-2xl text-center">
            <p className="text-red-600 font-bold">{error}</p>
        </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {quizzes.map((quiz) => (
          <Card key={quiz.id} className={`border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden group ${quiz.availability_status !== 'active' && !quiz.is_attempted ? 'opacity-75' : ''}`}>
            <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
              <div className="flex justify-between items-start">
                <div className="flex gap-2">
                    <Badge variant="outline" className="bg-blue-50 text-primary border-blue-100 font-bold uppercase text-[10px] tracking-widest px-2 py-0.5">
                    {quiz.question_format || 'Standard'}
                    </Badge>
                    
                    {quiz.is_attempted && (
                        <Badge className="bg-lime-600 text-white font-bold uppercase text-[10px] tracking-widest px-2 py-0.5">
                            Completed
                        </Badge>
                    )}

                    {quiz.availability_status === 'scheduled' && (
                        <Badge className="bg-amber-500 text-white font-bold uppercase text-[10px] tracking-widest px-2 py-0.5">
                            Scheduled
                        </Badge>
                    )}

                    {quiz.availability_status === 'expired' && !quiz.is_attempted && (
                        <Badge className="bg-red-500 text-white font-bold uppercase text-[10px] tracking-widest px-2 py-0.5">
                            Expired
                        </Badge>
                    )}
                </div>
                <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {new Date(quiz.created_at).toLocaleDateString()}
                </p>
              </div>
              <CardTitle className="text-xl font-bold text-slate-800 mt-2 line-clamp-1 group-hover:text-primary transition-colors flex items-center gap-2">
                {quiz.title}
                {quiz.requires_passcode && <Lock className="w-3.5 h-3.5 text-slate-400" />}
              </CardTitle>
              {quiz.description && (
                  <CardDescription className="line-clamp-1 text-slate-500">{quiz.description}</CardDescription>
              )}
            </CardHeader>
            
            <CardContent className="p-6 flex-1">
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-4 text-xs font-bold text-slate-500">
                    <div className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-slate-400" />
                        {quiz.time_limit ? `${quiz.time_limit} mins` : 'No limit'}
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-slate-400" />
                        ID: {quiz.link_id.substring(0, 8)}...
                    </div>
                </div>

                {quiz.availability_status === 'scheduled' && quiz.start_time && (
                    <div className="flex items-center gap-2 text-[10px] font-black text-amber-600 uppercase bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-100">
                        <Calendar className="w-3 h-3" />
                        Opens: {new Date(quiz.start_time).toLocaleString()}
                    </div>
                )}

                {quiz.availability_status === 'expired' && quiz.end_time && !quiz.is_attempted && (
                    <div className="flex items-center gap-2 text-[10px] font-black text-red-600 uppercase bg-red-50 px-3 py-1.5 rounded-lg border border-red-100">
                        <AlertCircle className="w-3 h-3" />
                        Closed: {new Date(quiz.end_time).toLocaleString()}
                    </div>
                )}
              </div>

              {/* Progress UI */}
              {progressMap[quiz.link_id] && progressMap[quiz.link_id].length > 0 && (
                <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-100 animate-in fade-in slide-in-from-top-1">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-primary uppercase">Generation Progress</span>
                    {doneMap[quiz.link_id] && <Badge className="bg-lime-600 text-white text-[8px] h-4">Complete</Badge>}
                  </div>
                  <div className="w-full bg-blue-100 rounded-full h-1.5 mb-2">
                      <div 
                        className="bg-primary h-1.5 rounded-full transition-all duration-500" 
                        style={{ width: `${(progressMap[quiz.link_id].length / progressMap[quiz.link_id][0].total) * 100}%` }}
                      />
                  </div>
                  {errorMap[quiz.link_id] && <p className="text-[10px] text-red-500 font-bold">{errorMap[quiz.link_id]}</p>}
                </div>
              )}
            </CardContent>

            <CardFooter className="p-4 bg-slate-50/30 border-t border-slate-100 flex flex-wrap gap-2">
              {quiz.is_attempted ? (
                <Button 
                    asChild
                    className="flex-1 bg-lime-600 hover:bg-lime-700 text-white font-bold h-9 text-xs shadow-lg shadow-lime-100"
                >
                    <Link href={`/attempts/${quiz.attempt_id}`} >
                        <HistoryIcon className="w-3.5 h-3.5 mr-1.5" /> View Results
                    </Link>
                </Button>
              ) : (
                <Button 
                    onClick={() => handleOpenQuiz(quiz)}
                    disabled={quiz.availability_status !== 'active'}
                    className={`flex-1 font-bold h-9 text-xs transition-all ${
                        quiz.has_draft 
                        ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-100' 
                        : 'bg-primary hover:bg-primary/90 text-white shadow-blue-100'
                    } ${quiz.availability_status !== 'active' ? 'opacity-50 grayscale' : 'shadow-lg'}`}
                >
                    {quiz.availability_status === 'scheduled' ? (
                        <>Scheduled</>
                    ) : quiz.availability_status === 'expired' ? (
                        <>Expired</>
                    ) : quiz.has_draft ? (
                        <><Play className="w-3.5 h-3.5 mr-1.5" /> Resume</>
                    ) : (
                        <><Play className="w-3.5 h-3.5 mr-1.5" /> Start</>
                    )}
                </Button>
              )}
              
              <Button 
                variant="outline"
                onClick={() => handleGenerate(quiz)}
                disabled={!!generatingQuizLinkId}
                className="flex-1 border-slate-200 text-slate-600 font-bold h-9 text-xs hover:bg-slate-100"
              >
                <Settings className="w-3.5 h-3.5 mr-1.5" /> Generate
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => handleViewMeta(quiz)}
                className="h-9 w-9 text-slate-400 hover:text-primary"
              >
                <Eye className="w-4 h-4" />
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => {
                  if (confirm('Are you sure you want to delete this quiz?')) {
                    fetch(route('quiz.delete', { id: quiz.id }), {
                      method: 'DELETE',
                      headers: {
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                      },
                      credentials: 'include',
                    })
                    .then((response) => response.json())
                    .then((data) => {
                      if (data.success) {
                        setQuizzes(quizzes.filter((q) => q.id !== quiz.id));
                      } else {
                        alert('Failed to delete quiz.');
                      }
                    });
                  }
                }}
                className="h-9 w-9 text-slate-400 hover:text-red-500"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      {/* Metadata Modal */}
      {metaModalOpen && selectedQuiz && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-6">
          <Card className="w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="text-xl font-bold text-slate-800">Quiz Details</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Title</p>
                      <p className="text-sm font-bold text-slate-700">{selectedQuiz.title}</p>
                  </div>
                  <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Format</p>
                      <p className="text-sm font-bold text-slate-700">{selectedQuiz.question_format || 'N/A'}</p>
                  </div>
                  <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Time Limit</p>
                      <p className="text-sm font-bold text-slate-700">{selectedQuiz.time_limit ? `${selectedQuiz.time_limit} mins` : 'No limit'}</p>
                  </div>
                  <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Created On</p>
                      <p className="text-sm font-bold text-slate-700">{new Date(selectedQuiz.created_at).toLocaleString()}</p>
                  </div>
              </div>
              {selectedQuiz.description && (
                <div className="space-y-1">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Description</p>
                    <p className="text-sm text-slate-600">{selectedQuiz.description}</p>
                </div>
              )}
            </CardContent>
            <CardFooter className="bg-slate-50 p-4 border-t flex justify-end">
              <Button onClick={() => setMetaModalOpen(false)} className="bg-slate-800 hover:bg-slate-900 text-white font-bold h-9">
                Close
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </div>
  );
}
