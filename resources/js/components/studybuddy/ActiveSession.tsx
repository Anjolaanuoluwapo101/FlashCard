import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, ChevronRight, RotateCcw, CheckCircle2, XCircle, Brain, LayoutGrid, Type, Layers, Map, Info } from 'lucide-react';

interface Question {
    id: number;
    question: string;
    options?: string[];
    answer?: string;
}

interface ActiveSessionProps {
    quizId: number;
    initialMode?: string;
    onExit: () => void;
}

export default function ActiveSession({ quizId, initialMode = 'objective', onExit }: ActiveSessionProps) {
    const [sessionId, setSessionId] = useState<number | null>(null);
    const [question, setQuestion] = useState<Question | null>(null);
    const [currentMode, setCurrentMode] = useState(initialMode);
    const [questionIndex, setQuestionIndex] = useState(1);
    const [questionFilter, setQuestionFilter] = useState<'unanswered' | 'answered' | 'all'>('unanswered');
    const [answer, setAnswer] = useState('');
    const [feedback, setFeedback] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [quizData, setQuizData] = useState<any>(null);
    const [currentChunk, setCurrentChunk] = useState(0);

    useEffect(() => {
        startOrResumeSession();
    }, [quizId]);

    useEffect(() => {
        if (sessionId) {
            fetchQuestion(sessionId, 1);
        }
    }, [questionFilter]);

    const startOrResumeSession = async () => {
        setLoading(true);
        try {
            const response = await fetch(route('studybuddy.startSession'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ quiz_id: quizId, current_mode: currentMode }),
            });
            const data = await response.json();
            if (data.session_id) {
                setSessionId(data.session_id);
                setQuizData(data.quiz);
                fetchQuestion(data.session_id, 1);
            }
        } catch (err) {
            setError('Failed to start session.');
            setLoading(false);
        }
    };

    const fetchQuestion = async (sid: number, step: number) => {
        setLoading(true);
        setError('');
        setFeedback(null);
        setAnswer('');
        try {
            const response = await fetch(route('studybuddy.nextQuestion', { sessionId: sid, step, filter: questionFilter }), {
                headers: { 'Accept': 'application/json' },
            });
            if (response.status === 404) {
                setError('No more questions found with the current filter.');
                setQuestion(null);
            } else {
                const data = await response.json();
                setQuestion(data.question);
                setQuestionIndex(step);
                setCurrentMode(data.mode);
                if (data.chunk_index !== undefined) {
                    setCurrentChunk(data.chunk_index);
                }
            }
        } catch (err) {
            setError('Failed to fetch question.');
        } finally {
            setLoading(false);
        }
    };

    const handleToggleMode = async () => {
        if (!sessionId) return;
        setLoading(true);
        try {
            const response = await fetch(route('studybuddy.toggleMode', { sessionId }), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
            });
            if (response.ok) {
                const data = await response.json();
                setCurrentMode(data.current_mode);
                fetchQuestion(sessionId, 1);
            }
        } catch (err) {
            setError('Failed to toggle mode.');
            setLoading(false);
        }
    };

    const handleJumpToSection = async (index: number) => {
        if (!sessionId) return;
        setLoading(true);
        try {
            const response = await fetch(route('studybuddy.jumpSection', { sessionId }), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ section_index: index }),
            });
            if (response.ok) {
                fetchQuestion(sessionId, 1);
            }
        } catch (err) {
            setError('Failed to jump to section.');
            setLoading(false);
        }
    };

    const handleSubmitAnswer = async () => {
        if (!sessionId || !question || !answer) return;
        setSubmitting(true);
        try {
            const response = await fetch(route('studybuddy.checkAnswer', { sessionId, questionId: question.id }), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ answer }),
            });
            const data = await response.json();
            setFeedback(data);
        } catch (err) {
            setError('Failed to submit answer.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleTagComplexity = async (level: number) => {
        if (!sessionId || !question) return;
        try {
            await fetch(route('studybuddy.tagComplexity', { sessionId, questionId: question.id }), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ complexity: level }),
            });
        } catch (err) {
            console.error('Failed to tag complexity');
        }
    };

    const renderModeIcon = () => {
        switch (currentMode) {
            case 'objective': return <LayoutGrid className="w-4 h-4" />;
            case 'theory': return <Type className="w-4 h-4" />;
            case 'mixed': return <Layers className="w-4 h-4" />;
            default: return <LayoutGrid className="w-4 h-4" />;
        }
    };

    return (
        <div className="space-y-8 max-w-3xl mx-auto animate-in fade-in duration-500">
            {/* Navigation & Toolbar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-4 border-b border-slate-200">
                <Button variant="ghost" size="sm" onClick={onExit} className="text-slate-500 font-bold hover:text-slate-800 hover:bg-slate-100 rounded-lg">
                    <ChevronLeft className="w-4 h-4 mr-2" />
                    Back to Dashboard
                </Button>
                
                <div className="flex items-center gap-3">
                    {quizData?.chunk_ids?.length > 1 && (
                        <div className="flex items-center bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-sm">
                            <Map className="w-4 h-4 mr-2 text-slate-400" />
                            <select 
                                className="text-xs font-bold bg-transparent border-none focus:ring-0 cursor-pointer pr-8 text-slate-700 max-w-[200px]"
                                onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setCurrentChunk(val);
                                    handleJumpToSection(val);
                                }}
                                value={currentChunk}
                            >
                                {quizData.chunks && quizData.chunks.length > 0 ? (
                                    quizData.chunks.map((chunk: any, idx: number) => (
                                        <option key={idx} value={idx}>
                                            S{idx + 1}: {chunk.summary ? (chunk.summary.length > 40 ? chunk.summary.substring(0, 40) + '...' : chunk.summary) : 'Overview'}
                                        </option>
                                    ))
                                ) : (
                                    quizData.chunk_ids.map((_: any, idx: number) => (
                                        <option key={idx} value={idx}>Section {idx + 1}</option>
                                    ))
                                )}
                            </select>
                        </div>
                    )}

                    <div className="h-8 w-px bg-slate-200 hidden sm:block mx-1"></div>

                    <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={handleToggleMode} 
                        className="h-9 gap-2 bg-white hover:bg-blue-50 hover:text-primary border-slate-200 hover:border-primary/30 rounded-xl font-bold text-xs"
                    >
                        {renderModeIcon()}
                        <span className="capitalize">{currentMode} Mode</span>
                    </Button>
                </div>
            </div>

            <Card className="relative shadow-2xl shadow-slate-200/50 border-slate-200 rounded-[2rem] overflow-hidden min-h-[500px] bg-white ring-1 ring-slate-100">
                {/* Syncing Overlay */}
                {(loading || submitting) && (
                    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/80 backdrop-blur-[4px] rounded-[2rem] transition-all duration-300">
                        <div className="bg-white p-8 rounded-3xl shadow-2xl border border-slate-100 flex flex-col items-center">
                            <div className="relative">
                                <Brain className="w-16 h-12 text-primary animate-bounce mb-4" />
                                <div className="absolute -top-1 -right-1 w-3 h-3 bg-lime-500 rounded-full animate-ping"></div>
                            </div>
                            <p className="text-slate-800 font-black text-xs uppercase tracking-[0.2em] animate-pulse">AI Syncing...</p>
                        </div>
                    </div>
                )}

                <CardHeader className="bg-slate-50/50 border-b border-slate-100 p-10">
                    <div className="flex justify-between items-center mb-6">
                        <div className="flex items-center gap-2">
                            <Badge className="bg-primary text-white font-black text-[10px] tracking-widest px-3 py-1 rounded-full uppercase">
                                Question {questionIndex}
                            </Badge>
                            {feedback && (
                                <Badge className={`${(feedback.is_correct || feedback.isCorrect || feedback.result === 'correct' || feedback.verdict === 'correct') ? 'bg-lime-600' : 'bg-red-500'} text-white font-black text-[10px] tracking-widest px-3 py-1 rounded-full uppercase`}>
                                    {(feedback.is_correct || feedback.isCorrect || feedback.result === 'correct' || feedback.verdict === 'correct') ? 'Correct' : 'Incorrect'}
                                </Badge>
                            )}
                        </div>
                        <div className="flex gap-1.5 bg-slate-200/50 p-1 rounded-xl">
                            {(['unanswered', 'answered', 'all'] as const).map((f) => (
                                <button 
                                    key={f}
                                    onClick={() => setQuestionFilter(f)} 
                                    className={`text-[9px] uppercase font-black px-3 py-1.5 rounded-lg transition-all ${questionFilter === f ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>
                    </div>
                    <CardTitle className="text-2xl text-slate-800 leading-snug font-black tracking-tight">
                        {question?.question}
                    </CardTitle>
                </CardHeader>
                
                <CardContent className="p-10 space-y-8">
                    {question?.options ? (
                        <div className="grid gap-4">
                            {question.options.map((option, idx) => {
                                const isSelected = answer === option;
                                return (
                                    <div 
                                        key={idx}
                                        onClick={() => !feedback && setAnswer(option)}
                                        className={`group flex items-center p-5 border-2 rounded-2xl cursor-pointer transition-all duration-200 ${
                                            isSelected 
                                            ? 'border-primary bg-blue-50/50 shadow-md ring-1 ring-primary/20' 
                                            : 'border-slate-100 hover:border-primary/30 hover:bg-slate-50/50'
                                        } ${feedback && 'opacity-60 grayscale-[0.3]'}`}
                                    >
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center mr-5 border-2 text-sm font-black transition-all ${
                                            isSelected ? 'bg-primary border-primary text-white rotate-3 shadow-lg shadow-blue-200' : 'bg-white border-slate-100 text-slate-400 group-hover:border-primary/20 group-hover:text-primary'
                                        }`}>
                                            {String.fromCharCode(65 + idx)}
                                        </div>
                                        <span className={`text-md ${isSelected ? 'text-slate-900 font-bold' : 'text-slate-600 font-medium'}`}>{option}</span>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="relative">
                            <textarea
                                className="w-full min-h-[180px] p-6 border-2 border-slate-100 rounded-[1.5rem] focus:ring-8 focus:ring-blue-50 focus:border-primary transition-all text-slate-800 outline-none resize-none font-medium placeholder:text-slate-300 shadow-inner bg-slate-50/30"
                                placeholder="Explain your answer here for AI evaluation..."
                                value={answer}
                                onChange={(e) => setAnswer(e.target.value)}
                                disabled={!!feedback}
                            />
                            <div className="absolute bottom-4 right-4 text-[10px] font-bold text-slate-300 uppercase tracking-widest flex items-center gap-1.5">
                                <Info className="w-3 h-3" /> Minimum 20 characters
                            </div>
                        </div>
                    )}

                    {feedback && (
                        <div className={`p-8 rounded-[2rem] animate-in slide-in-from-top-4 duration-500 border-2 ${
                            (feedback.is_correct || feedback.isCorrect || feedback.result === 'correct' || feedback.verdict === 'correct') 
                            ? 'bg-lime-50/50 border-lime-200 shadow-xl shadow-lime-100/50' 
                            : 'bg-red-50/50 border-red-200 shadow-xl shadow-red-100/50'
                        }`}>
                            <div className="flex items-start mb-6">
                                <div className={`p-3 rounded-2xl mr-4 shadow-lg ${
                                    (feedback.is_correct || feedback.isCorrect || feedback.result === 'correct' || feedback.verdict === 'correct') ? 'bg-lime-600 text-white' : 'bg-red-500 text-white'
                                }`}>
                                    {(feedback.is_correct || feedback.isCorrect || feedback.result === 'correct' || feedback.verdict === 'correct') ? (
                                        <CheckCircle2 className="w-6 h-6" />
                                    ) : (
                                        <XCircle className="w-6 h-6" />
                                    )}
                                </div>
                                <div className="flex-1">
                                    <p className={`text-xl font-black ${(feedback.is_correct || feedback.isCorrect || feedback.result === 'correct' || feedback.verdict === 'correct') ? 'text-lime-800' : 'text-red-800'}`}>
                                        {(feedback.is_correct || feedback.isCorrect || feedback.result === 'correct' || feedback.verdict === 'correct') ? 'Excellent!' : 'Not quite right'}
                                    </p>
                                    {(feedback.similarity !== undefined && feedback.similarity !== null) && (
                                        <div className="flex items-center gap-2 mt-1">
                                            <div className="w-20 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                                                <div className="bg-primary h-full rounded-full" style={{ width: `${feedback.similarity}%` }}></div>
                                            </div>
                                            <p className="text-[10px] text-slate-500 font-black uppercase tracking-wider">Similarity: {feedback.similarity}%</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                            
                            {feedback.aiFeedback && (
                                <div className="bg-white/60 p-5 rounded-2xl border border-white/40 mb-6">
                                    <p className="text-sm text-slate-700 font-medium italic leading-relaxed">"{feedback.aiFeedback}"</p>
                                </div>
                            )}
                            
                            {feedback.correct_answer && (
                                <div className="pt-4 border-t border-slate-200/50">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Official Reference Answer:</p>
                                    <p className="text-sm text-slate-800 font-bold leading-relaxed">{feedback.correct_answer}</p>
                                </div>
                            )}

                            <div className="mt-8 flex flex-col gap-4">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Rate this question's difficulty:</span>
                                <div className="flex gap-3">
                                    {[1, 2, 3].map((lvl) => (
                                        <button
                                            key={lvl}
                                            onClick={() => handleTagComplexity(lvl)}
                                            className="flex-1 text-[10px] py-2.5 rounded-xl border-2 border-slate-200 hover:border-primary hover:bg-blue-50 transition-all uppercase font-black text-slate-500 hover:text-primary shadow-sm bg-white"
                                        >
                                            Level {lvl}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </CardContent>

                <CardFooter className="bg-slate-50/50 border-t border-slate-100 p-8 flex flex-col gap-6">
                    {error && <p className="text-red-600 text-xs font-black bg-red-100 px-4 py-3 rounded-xl border-2 border-red-200 text-center w-full">{error}</p>}
                    
                    <div className="flex w-full justify-between items-center gap-6">
                        <Button 
                            variant="outline" 
                            className="flex-1 h-14 rounded-2xl text-slate-500 hover:bg-white border-2 border-slate-200 font-black uppercase tracking-widest text-[10px] shadow-sm transition-all active:scale-95"
                            onClick={() => fetchQuestion(sessionId!, Math.max(1, questionIndex - 1))}
                            disabled={questionIndex <= 1 || loading}
                        >
                            <ChevronLeft className="w-4 h-4 mr-2" />
                            Previous
                        </Button>

                        {!feedback ? (
                            <Button 
                                className="flex-[2] h-14 rounded-2xl bg-primary hover:bg-primary/90 text-white font-black uppercase tracking-widest text-[10px] shadow-xl shadow-blue-200 transition-all active:scale-95"
                                onClick={handleSubmitAnswer}
                                disabled={submitting || !answer || loading}
                            >
                                {submitting ? 'Validating...' : 'Check Answer'}
                            </Button>
                        ) : (
                            <Button 
                                variant="outline"
                                className="flex-[2] h-14 rounded-2xl bg-white border-primary border-2 text-primary font-black uppercase tracking-widest text-[10px] shadow-lg shadow-blue-50 transition-all active:scale-95 hover:bg-blue-50"
                                onClick={() => {
                                    setFeedback(null);
                                    setAnswer('');
                                }}
                            >
                                <RotateCcw className="w-4 h-4 mr-2" />
                                Try Again
                            </Button>
                        )}

                        <Button 
                            variant="outline" 
                            className="flex-1 h-14 rounded-2xl text-slate-500 hover:bg-white border-2 border-slate-200 font-black uppercase tracking-widest text-[10px] shadow-sm transition-all active:scale-95"
                            onClick={() => fetchQuestion(sessionId!, questionIndex + 1)}
                            disabled={loading}
                        >
                            Next
                            <ChevronRight className="w-4 h-4 ml-2" />
                        </Button>
                    </div>
                </CardFooter>
            </Card>
        </div>
    );
}
