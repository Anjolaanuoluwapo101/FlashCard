import { useState, FormEvent, useEffect } from "react";
import { Button } from '@/components/ui/button';
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { CheckCircle2, Circle } from "lucide-react";
import { csrfHeaders } from '@/lib/csrf';

// Interface representing an objective question with optional multiple choice options
interface ObjectiveQuestion {
    id: number; // Unique identifier for the question
    file_chunk_question_id: number; // Identifier for the file chunk this question belongs to
    question: string; // The question text
    answer: string; // The correct answer
    options?: string[]; // Optional array of answer options for multiple choice
}

// Interface representing a theory question (open-ended)
interface TheoryQuestion {
    id: number; // Unique identifier for the question
    file_chunk_question_id: number; // Identifier for the file chunk this question belongs to
    question: string; // The question text
    answer: string; // The correct answer
}

// Type representing quiz metadata or false if not available
type QuizData = {
    id: number;
    title: string;
    description: string;
    link_id: string;
    question_format: string;
    time_limit: number | null;
    start_time: string;
    end_time: string;
} | false;

export default function Questions({
    ObjectiveQuestions = [],
    TheoryQuestions = [],
    loading = false,
    page = 1,
    totalQuestions = 0,
    hasNextPage = false,
    hasPrevPage = false,
    fetchPageQuestions,
    quizData = false,
    onDraftSaving,
    onDraftSaved
}: {
    ObjectiveQuestions?: ObjectiveQuestion[],
    TheoryQuestions?: TheoryQuestion[],
    loading?: boolean,
    page?: number,
    totalQuestions?: number,
    hasNextPage?: boolean,
    hasPrevPage?: boolean,
    fetchPageQuestions: (page: number) => void,
    quizData?: QuizData,
    onDraftSaving?: () => void,
    onDraftSaved?: () => void
}) {
    const fileChunkId = ObjectiveQuestions.length > 0
        ? ObjectiveQuestions[0].file_chunk_question_id
        : (TheoryQuestions.length > 0 ? TheoryQuestions[0].file_chunk_question_id : null);

    if (fileChunkId == null) {
        return <div className="text-red-500 font-bold p-8 bg-red-50 rounded-2xl border-2 border-red-100 text-center">No questions available for this section.</div>;
    }

    const [objectiveAnswers, setObjectiveAnswers] = useState<Record<number, string>>({});
    const [theoryAnswers, setTheoryAnswers] = useState<Record<number, string>>({});
    const [message, setMessage] = useState('');

    const loadDraftAnswers = (quizId: number | null) => {
        if (!quizId) return;
        fetch(`/draft/load?quiz_id=${quizId}`, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
            },
            credentials: 'include',
        })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    if (data.objectiveAnswers) setObjectiveAnswers(data.objectiveAnswers);
                    if (data.theoryAnswers) setTheoryAnswers(data.theoryAnswers);
                    setMessage('Draft loaded.');
                }
            });
    };

    useEffect(() => {
        if (ObjectiveQuestions.length === 0 && TheoryQuestions.length === 0) {
            return;
        }
        loadDraftAnswers(quizData ? quizData.id : null);
    }, [fileChunkId]);

    // Callers pass the answers they just computed: state is not updated yet when this runs,
    // so reading objectiveAnswers/theoryAnswers here would save the previous values.
    const saveAnswers = (
        objective: Record<number, string> = objectiveAnswers,
        theory: Record<number, string> = theoryAnswers,
    ) => {
        if (quizData === false) {
            setMessage('Quiz data not available for saving draft.');
            return;
        }
        if (onDraftSaving) onDraftSaving();
        fetch('/draft/save', {
            method: 'POST',
            headers: {
                ...csrfHeaders(),
                'Accept': 'application/json',
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
                quiz_id: quizData ? quizData.id : null,
                objectiveAnswers: objective,
                theoryAnswers: theory,
            }),
        })
            .then(res => res.json())
            .then(data => {
                if (data.success) setMessage('Progress autosaved.');
                if (onDraftSaved) onDraftSaved();
            })
            .catch(() => {
                if (onDraftSaved) onDraftSaved();
            });
    }

    return (
        <div className="space-y-12">
            {/* Objective Questions Section */}
            {ObjectiveQuestions.length > 0 && (
                <div className="space-y-8">
                    <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                        <div className="bg-slate-800 text-white w-6 h-6 rounded-md flex items-center justify-center font-black text-[10px]">MCQ</div>
                        <h3 className="text-sm font-black uppercase tracking-widest text-slate-500">Multiple Choice Questions</h3>
                    </div>
                    {ObjectiveQuestions.map((q) => (
                        <Card key={q.id} className="border-slate-200 shadow-sm rounded-2xl overflow-hidden hover:shadow-md transition-shadow">
                            <CardContent className="p-8 space-y-6">
                                <p className="text-xl font-bold text-slate-800 leading-relaxed">{q.question}</p>
                                <div className="grid gap-3">
                                    {q.options && q.options.map((option, i) => {
                                        const isSelected = objectiveAnswers[q.id] === option;
                                        return (
                                            <div 
                                                key={i} 
                                                onClick={() => {
                                                    const next = { ...objectiveAnswers, [q.id]: option };
                                                    setObjectiveAnswers(next);
                                                    saveAnswers(next, theoryAnswers);
                                                }}
                                                className={`flex items-center p-4 border-2 rounded-xl cursor-pointer transition-all ${isSelected ? 'border-primary bg-blue-50/50 ring-1 ring-primary/20' : 'border-slate-100 hover:border-slate-200 hover:bg-slate-50'}`}
                                            >
                                                <div className={`mr-4 transition-colors ${isSelected ? 'text-primary' : 'text-slate-200'}`}>
                                                    {isSelected ? <CheckCircle2 className="w-6 h-6" /> : <Circle className="w-6 h-6" />}
                                                </div>
                                                <span className={`text-md ${isSelected ? 'text-slate-900 font-bold' : 'text-slate-600 font-medium'}`}>{option}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        let tempObjectiveAnswers = { ...objectiveAnswers };
                                        delete tempObjectiveAnswers[q.id];
                                        setObjectiveAnswers(tempObjectiveAnswers);
                                        saveAnswers(tempObjectiveAnswers, theoryAnswers);
                                    }}
                                    className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-red-500 transition-colors"
                                >
                                    Reset Selection
                                </Button>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {/* Theory Questions Section */}
            {TheoryQuestions.length > 0 && (
                <div className="space-y-8 pt-6">
                    <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                        <div className="bg-slate-800 text-white w-6 h-6 rounded-md flex items-center justify-center font-black text-[10px]">TXT</div>
                        <h3 className="text-sm font-black uppercase tracking-widest text-slate-500">Open-Ended Questions</h3>
                    </div>
                    {TheoryQuestions.map((q) => (
                        <Card key={q.id} className="border-slate-200 shadow-sm rounded-2xl overflow-hidden hover:shadow-md transition-shadow">
                            <CardContent className="p-8 space-y-6">
                                <p className="text-xl font-bold text-slate-800 leading-relaxed">{q.question}</p>
                                <textarea
                                    id={`theory-answer-${q.id}`}
                                    rows={4}
                                    className="w-full p-5 border-2 border-slate-100 rounded-xl focus:ring-8 focus:ring-blue-50 focus:border-primary transition-all text-slate-800 outline-none resize-none font-medium placeholder:text-slate-300 shadow-inner bg-slate-50/30"
                                    placeholder="Type your comprehensive answer here..."
                                    value={theoryAnswers[q.id] || ''}
                                    onChange={(e) => setTheoryAnswers({ ...theoryAnswers, [q.id]: e.target.value })}
                                    onBlur={() => saveAnswers()}
                                />
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        let tempTheoryAnswers = { ...theoryAnswers };
                                        delete tempTheoryAnswers[q.id];
                                        setTheoryAnswers(tempTheoryAnswers);
                                        saveAnswers(objectiveAnswers, tempTheoryAnswers);
                                    }}
                                    className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-red-500 transition-colors"
                                >
                                    Clear Answer
                                </Button>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {message && (
                <div className="text-center">
                    <span className="inline-block px-4 py-1.5 bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] rounded-full">{message}</span>
                </div>
            )}
        </div>
    );
}
