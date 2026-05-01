import AuthLayout from '@/layouts/auth-layout';
import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';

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
    return (
        <AuthLayout title="Review Quiz Results" description={`Results for ${attempt.quiz.title}`}>
            <Head title={`Results: ${attempt.quiz.title}`} />
            <div className="max-w-4xl mx-auto space-y-8">
                {/* Header Section */}
                <div className="bg-white p-6 rounded-lg shadow-sm border flex justify-between items-center">
                    <div>
                        <Link href="/attempts" className="text-sm text-blue-600 hover:underline mb-2 block">
                            &larr; Back to History
                        </Link>
                        <h1 className="text-2xl font-bold">{attempt.quiz.title}</h1>
                        <p className="text-gray-500">Grading Status: 
                            <span className={`ml-2 font-semibold ${attempt.grading_status === 'completed' ? 'text-green-600' : 'text-yellow-600'}`}>
                                {attempt.grading_status.toUpperCase()}
                            </span>
                        </p>
                    </div>
                    <div className="text-right">
                        <div className="text-4xl font-black text-blue-600">{attempt.total_score}</div>
                        <div className="text-sm text-gray-500 font-medium">Total Score</div>
                        <div className="text-xs text-gray-400 mt-1">
                            Obj: {attempt.objective_score} | Theory: {attempt.theory_score}
                        </div>
                    </div>
                </div>

                {/* Responses Section */}
                <div className="space-y-6">
                    {responses.map((resp, index) => (
                        <div key={resp.id} className={`p-6 rounded-lg border-l-4 shadow-sm bg-white ${resp.is_correct ? 'border-l-green-500' : 'border-l-red-500'}`}>
                            <div className="flex justify-between mb-4">
                                <span className="text-xs font-bold uppercase text-gray-400 tracking-widest">Question {index + 1} • {resp.question_type}</span>
                                <span className={`text-xs font-bold px-2 py-1 rounded ${resp.is_correct ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                    {resp.is_correct ? 'CORRECT' : 'INCORRECT'} (+{resp.score})
                                </span>
                            </div>
                            
                            <h3 className="text-lg font-medium text-gray-900 mb-4">{resp.question_text}</h3>

                            {/* User Answer Block */}
                            <div className="space-y-4">
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Your Answer:</p>
                                    <div className={`p-3 rounded border ${resp.is_correct ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                                        {resp.question_type === 'objective' ? resp.user_answer.option_text : resp.user_answer.answer_text}
                                    </div>
                                </div>

                                {/* Correct Answer Block (Only if incorrect) */}
                                {!resp.is_correct && (
                                    <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                                        <p className="text-xs font-semibold text-green-600 uppercase mb-1">Correct Answer:</p>
                                        <div className="p-3 rounded border border-green-200 bg-green-50 text-green-800 font-medium">
                                            {resp.correct_answer}
                                        </div>
                                    </div>
                                )}

                                {/* Grading Notes (Tutor Feedback) */}
                                {resp.grading_notes && (
                                    <div className="mt-4 pt-4 border-t border-gray-100">
                                        <p className="text-xs font-semibold text-blue-600 uppercase mb-1 italic">Tutor Feedback:</p>
                                        <p className="text-sm text-gray-600 italic">"{resp.grading_notes}"</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="flex justify-center pb-12">
                     <Link href="/attempts">
                        <Button variant="outline" className="px-8">
                            Return to History
                        </Button>
                    </Link>
                </div>
            </div>
        </AuthLayout>
    );
}
