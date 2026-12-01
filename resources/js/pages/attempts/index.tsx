import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { History, Eye, Calendar, Award, ChevronRight, Folder } from 'lucide-react';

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

// Laravel sends pagination labels as HTML entities; map the known ones instead of injecting markup.
const paginationLabel = (label: string): string =>
    label.replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/<[^>]*>/g, '');

export default function Index({ initialAttempts, moduleProgress }: Props) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Quiz History', href: '/quiz/attempts' }]}>
            <Head title="My Quiz Attempts" />
            
            <div className="max-w-6xl mx-auto p-8 space-y-10 animate-in fade-in duration-500">
                <header className="flex items-center gap-4">
                    <div className="p-3 bg-slate-800 rounded-xl shadow-lg">
                        <History className="w-8 h-8 text-white" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-black text-slate-800 tracking-tight">Quiz History</h1>
                        <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Review your past performance and feedback</p>
                    </div>
                </header>

                {/* Module Mastery Cards */}
                {moduleProgress.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                        {moduleProgress.map((mod) => (
                            <Card key={mod.module_id} className="border-slate-200 shadow-sm overflow-hidden rounded-2xl">
                                <CardHeader className="bg-slate-50/50 border-b border-slate-100 p-6">
                                    <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                        <Folder className="w-5 h-5 text-primary" />
                                        {mod.module_name}
                                    </CardTitle>
                                    <CardDescription className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                        {mod.file_count > 0 ? `${mod.file_count} file(s)` : 'No files'}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="p-6">
                                    <div className="space-y-4">
                                        {/* Mastery Progress Bar */}
                                        <div className="flex items-center justify-between text-xs font-bold mb-1">
                                            <span className="text-slate-500">Mastery</span>
                                            <span className="text-slate-800">{mod.mastery_percent}%</span>
                                        </div>
                                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-primary transition-all duration-500"
                                                style={{ width: `${mod.mastery_percent}%` }}
                                            ></div>
                                        </div>
                                        
                                        {/* Stats */}
                                        <div className="grid grid-cols-3 gap-3">
                                            <div className="bg-blue-50 p-3 rounded-xl text-center">
                                                <p className="text-[10px] font-bold text-slate-500 uppercase">Total Questions</p>
                                                <p className="text-sm font-bold text-slate-800">{mod.total_questions}</p>
                                            </div>
                                            <div className="bg-emerald-50 p-3 rounded-xl text-center">
                                                <p className="text-[10px] font-bold text-emerald-600 uppercase">Mastered</p>
                                                <p className="text-sm font-bold text-emerald-800">{mod.mastered_questions}</p>
                                            </div>
                                            <div className="bg-amber-50 p-3 rounded-xl text-center">
                                                <p className="text-[10px] font-bold text-amber-600 uppercase">Struggling</p>
                                                <p className="text-sm font-bold text-amber-800">{mod.struggling_questions}</p>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                                <CardFooter className="bg-transparent p-6 border-t border-slate-100 flex justify-end">
                                    <Button
                                        asChild
                                        variant="outline"
                                        size="sm"
                                        className="text-[10px] font-bold text-slate-600 hover:text-primary border-slate-200 hover:bg-slate-50"
                                    >
                                        <Link href={`/study-buddy`}>
                                            <Eye className="w-3 h-3 mr-1.5" />
                                            Study Weak Areas
                                        </Link>
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                )}

                {/* Recent Attempts Table */}
                <Card className="border-slate-200 shadow-sm overflow-hidden rounded-2xl">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                        <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <History className="w-5 h-5 text-slate-400" />
                            Recent Attempts
                        </CardTitle>
                        {initialAttempts.data.length > 0 && (
                            <Button asChild variant="outline" size="sm" className="text-[10px] font-bold text-slate-600 hover:bg-slate-50 text-xs px-3 py-1.5">
                                <Link href="/quiz/attempts">
                                    View All
                                </Link>
                            </Button>
                        )}
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200">
                                <thead className="bg-slate-50/50">
                                    <tr>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Quiz Information</th>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Submitted At</th>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Performance</th>
                                        <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Status</th>
                                        <th className="px-8 py-5 text-right text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-slate-100">
                                    {initialAttempts.data.length > 0 ? (
                                        initialAttempts.data.map((attempt) => (
                                            <tr key={attempt.id} className="hover:bg-slate-50/50 transition-colors group">
                                                <td className="px-8 py-6 whitespace-nowrap">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
                                                            <Award className="w-5 h-5 text-primary" />
                                                        </div>
                                                        <div>
                                                            <div className="text-sm font-black text-slate-700 group-hover:text-primary transition-colors">{attempt.quiz?.title || 'Unknown Quiz'}</div>
                                                            <div className="text-[10px] text-slate-400 font-bold uppercase">ID: {attempt.id}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-8 py-6 whitespace-nowrap">
                                                    <div className="flex items-center gap-2 text-sm text-slate-600 font-medium">
                                                        <Calendar className="w-4 h-4 text-slate-300" />
                                                        {new Date(attempt.submitted_at).toLocaleDateString()}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 font-bold ml-6">
                                                        {new Date(attempt.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                </td>
                                                <td className="px-8 py-6 whitespace-nowrap">
                                                    <div className="text-lg font-black text-slate-800">
                                                        {attempt.total_score}
                                                    </div>
                                                    <div className="text-[9px] font-black text-slate-400 uppercase tracking-wider">
                                                        Obj: {attempt.objective_score} | Theory: {attempt.theory_score}
                                                    </div>
                                                </td>
                                                <td className="px-8 py-6 whitespace-nowrap">
                                                    <Badge className={`font-black text-[9px] tracking-widest px-3 py-1 rounded-full uppercase ${
                                                        attempt.grading_status === 'completed' ? 'bg-lime-50 text-lime-700 border-lime-200' : 
                                                        attempt.grading_status === 'failed' ? 'bg-red-50 text-red-700 border-red-200' : 
                                                        'bg-amber-50 text-amber-700 border-amber-200'
                                                    }`} variant="outline">
                                                        {attempt.grading_status}
                                                    </Badge>
                                                </td>
                                                <td className="px-8 py-6 whitespace-nowrap text-right">
                                                    <Link href={`/quiz/attempts/${attempt.id}`}>
                                                        <Button variant="outline" size="sm" className="h-9 px-4 rounded-xl border-slate-200 font-bold text-xs text-slate-600 hover:bg-primary hover:text-white hover:border-primary transition-all">
                                                            Review <ChevronRight className="w-3.5 h-3.5 ml-1" />
                                                        </Button>
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={5} className="px-8 py-20 text-center">
                                                <History className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                                                <p className="text-slate-400 font-medium italic">You haven't attempted any quizzes yet.</p>
                                                <Button variant="outline" size="sm" className="mt-4 text-[10px] font-bold text-slate-600 hover:text-primary border-slate-200 hover:bg-slate-50">
                                                    <Link href="/file/show">
                                                        <ChevronRight className="w-3.5 h-3.5 mr-1" /> Create Your First Quiz
                                                    </Link>
                                                </Button>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>

                {/* Pagination */}
                {initialAttempts.data.length > 0 && (
                    <div className="flex justify-center items-center gap-2 pt-4">
                        {initialAttempts.links.map((link, i) => (
                            <Link
                                key={i}
                                href={link.url || '#'}
                                className={`min-w-[40px] h-10 flex items-center justify-center rounded-xl border-2 font-black text-xs transition-all ${
                                    link.active 
                                    ? 'bg-primary border-primary text-white shadow-lg shadow-blue-100' 
                                    : 'bg-white border-slate-100 text-slate-400 hover:border-primary hover:text-primary'
                                } ${!link.url && 'opacity-30 cursor-not-allowed pointer-events-none'}`}
                            >
                                {paginationLabel(link.label)}
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
