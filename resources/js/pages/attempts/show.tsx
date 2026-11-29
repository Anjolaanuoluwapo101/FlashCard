import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ChevronLeft, CheckCircle2, XCircle, MessageSquare, Award, AlertTriangle, Target } from 'lucide-react';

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

export default function Show({ attempt, responses }: Props) {
    // Group responses by chunk for per-chunk breakdown
    const responsesByChunk = responses.reduce((acc, resp) => {
        // We don't have chunk info directly, but we can group by correctness
        return acc;
    }, {} as Record<string, Response[]>);

    const totalCorrect = responses.filter(r => r.is_correct).length;
    const totalQuestions = responses.length;
    const accuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

    return (
        <AppLayout breadcrumbs={[
            { title: 'Quiz History', href: '/quiz/attempts' },
            { title: 'Review Results', href: '#' }
        ]}>
            <Head title={`Results: ${attempt.quiz.title}`} />
            
            <div className="max-w-4xl mx-auto p-8 space-y-10 animate-in fade-in duration-500">
                {/* Header Section */}
                <div className="bg-white p-8 rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-200 flex flex-col md:flex-row justify-between items-center gap-8 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-2 h-full bg-primary"></div>
                    <div className="flex-1 space-y-4 text-center md:text-left">
                        <Link href="/quiz/attempts" className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center justify-center md:justify-start gap-2 hover:translate-x-[-4px] transition-transform">
                            <ChevronLeft className="w-4 h-4" /> Back to History
                        </Link>
                        <h1 className="text-3xl font-black text-slate-800 tracking-tight">{attempt.quiz.title}</h1>
                        <div className="flex items-center justify-center md:justify-start gap-3">
                            <Badge className={`font-black text-[9px] tracking-widest px-3 py-1 rounded-full uppercase ${attempt.grading_status === 'completed' ? 'bg-lime-600' : 'bg-amber-500'} text-white`}>
                                {attempt.grading_status}
                            </Badge>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Attempt ID: #{attempt.id}</span>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-6 bg-slate-50 px-8 py-6 rounded-3xl border border-slate-100 shadow-inner">
                        <div className="text-center">
                            <div className="text-4xl font-black text-primary tracking-tighter">{attempt.total_score}</div>
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-1">Total Score</div>
                        </div>
                        <div className="h-10 w-px bg-slate-200"></div>
                        <div className="space-y-1 text-left">
                            <p className="text-[9px] font-black text-slate-500 uppercase flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-lime-500"></span> Obj: {attempt.objective_score}
                            </p>
                            <p className="text-[9px] font-black text-slate-500 uppercase flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span> Theory: {attempt.theory_score}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Accuracy Summary */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 text-center">
                        <div className="text-3xl font-black text-primary">{totalQuestions}</div>
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Total Questions</p>
                    </div>
                    <div className="bg-emerald-50 p-6 rounded-2xl border border-emerald-100 text-center">
                        <div className="text-3xl font-black text-emerald-600">{totalCorrect}</div>
                        <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest mt-1">Correct</p>
                    </div>
                    <div className="bg-red-50 p-6 rounded-2xl border border-red-100 text-center">
                        <div className="text-3xl font-black text-red-600">{totalQuestions - totalCorrect}</div>
                        <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest mt-1">Incorrect</p>
                    </div>
                    <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100 text-center">
                        <div className="text-3xl font-black text-blue-600">{accuracy}%</div>
                        <p className="text-[10px] font-bold text-blue-500 uppercase tracking-widest mt-1">Accuracy</p>
                    </div>
                </div>

                {/* Responses Section */}
                <div className="space-y-8">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                        <div className="flex items-center gap-2">
                            <Target className="w-4 h-4 text-slate-400" />
                            <h2 className="text-sm font-black uppercase tracking-widest text-slate-500">Detailed Question Breakdown</h2>
                        </div>
                        <Badge className={`font-black text-[9px] tracking-widest px-3 py-1 rounded-full uppercase ${accuracy >= 70 ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-amber-50 text-amber-600 border-amber-200'}`}>
                            {accuracy}% Accuracy
                        </Badge>
                    </div>

                    {responses.map((resp, index) => (
                        <Card key={resp.id} className={`overflow-hidden border-2 rounded-[1.5rem] transition-all ${resp.is_correct ? 'border-lime-100' : 'border-red-100'}`}>
                            <div className={`px-6 py-3 flex justify-between items-center ${resp.is_correct ? 'bg-lime-50/50' : 'bg-red-50/50'}`}>
                                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Question {index + 1} • {resp.question_type}</span>
                                <Badge className={`font-black text-[9px] tracking-widest px-2.5 py-0.5 rounded-full uppercase ${resp.is_correct ? 'bg-lime-600 text-white' : 'bg-red-500 text-white'}`}>
                                    {resp.is_correct ? 'CORRECT' : 'INCORRECT'} (+{resp.score})
                                </Badge>
                            </div>
                            
                            <CardContent className="p-8 space-y-8">
                                <h3 className="text-xl font-bold text-slate-800 leading-relaxed">{resp.question_text}</h3>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* User Answer */}
                                    <div className="space-y-3">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                            Your Answer
                                        </p>
                                        <div className={`p-5 rounded-2xl border-2 font-bold text-sm ${resp.is_correct ? 'bg-lime-50 border-lime-200 text-lime-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                                            {resp.question_type === 'objective' ? resp.user_answer.option_text : resp.user_answer.answer_text}
                                        </div>
                                    </div>

                                    {/* Correct Answer (Only if incorrect) */}
                                    {!resp.is_correct && (
                                        <div className="space-y-3 animate-in fade-in slide-in-from-left-2 duration-300">
                                            <p className="text-[10px] font-bold text-lime-600 uppercase tracking-widest flex items-center gap-2">
                                                <CheckCircle2 className="w-3.5 h-3.5" /> Correct Answer
                                            </p>
                                            <div className="p-5 rounded-2xl border-2 border-lime-200 bg-white text-slate-800 font-bold text-sm shadow-sm">
                                                {resp.correct_answer}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Grading Notes / Tutor Feedback */}
                                {resp.grading_notes && (
                                    <div className="bg-blue-50/50 p-6 rounded-2xl border-2 border-blue-100 flex gap-4">
                                        <div className="p-2 bg-primary rounded-xl h-fit shadow-md shadow-blue-100">
                                            <MessageSquare className="w-4 h-4 text-white" />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-bold text-primary uppercase tracking-widest">AI Tutor Feedback</p>
                                            <p className="text-sm text-slate-700 font-medium italic leading-relaxed">"{resp.grading_notes}"</p>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>

                <div className="flex justify-center pt-6 pb-20">
                    <Link href="/quiz/attempts">
                        <Button className="bg-slate-800 hover:bg-slate-900 text-white font-black uppercase tracking-widest text-[10px] px-12 h-14 rounded-2xl shadow-xl transition-all active:scale-95">
                            Return to Quiz History
                        </Button>
                    </Link>
                </div>
            </div>
        </AppLayout>
    );
}
