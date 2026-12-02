import { useState, useEffect } from "react";
import { Button } from '@/components/ui/button';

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
    quizData = false,
    onDraftSaving,
    onDraftSaved
}: {
    ObjectiveQuestions?: ObjectiveQuestion[],
    TheoryQuestions?: TheoryQuestion[],
    quizData?: QuizData,
    onDraftSaving?: () => void,
    onDraftSaved?: () => void
}) {
    const fileChunkId = ObjectiveQuestions.length > 0
        ? ObjectiveQuestions[0].file_chunk_question_id
        : (TheoryQuestions.length > 0 ? TheoryQuestions[0].file_chunk_question_id : null);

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

    // Must come after every hook: returning earlier changes hook order between renders.
    if (fileChunkId == null) {
        return <p className="rounded border bg-card p-8 text-center text-muted-foreground" role="status">No questions available for this section.</p>;
    }

    return (
        <div className="space-y-12">
            {/* Objective Questions Section */}
            {ObjectiveQuestions.length > 0 && (
                <section className="space-y-2" aria-labelledby="mcq-heading">
                    <h3 id="mcq-heading" className="border-b pb-3 text-lg font-semibold">Multiple choice</h3>
                    <ol className="divide-y">
                        {ObjectiveQuestions.map((q, index) => (
                            <li key={q.id} className="py-8">
                                <fieldset className="space-y-4">
                                    <legend className="flex max-w-prose gap-3 text-lg font-semibold">
                                        <span className="tabular-nums text-muted-foreground">{index + 1}.</span>
                                        <span>{q.question}</span>
                                    </legend>
                                    <div className="grid gap-2 sm:pl-8" role="radiogroup" aria-label={q.question}>
                                        {q.options && q.options.map((option, i) => {
                                            const isSelected = objectiveAnswers[q.id] === option;
                                            return (
                                                <label
                                                    key={i}
                                                    className={`relative flex min-h-11 cursor-pointer items-center gap-3 rounded border py-2 pr-4 pl-4 transition-colors duration-150 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 ${
                                                        isSelected ? 'border-primary bg-accent' : 'border-border hover:bg-accent/60'
                                                    }`}
                                                >
                                                    <input
                                                        type="radio"
                                                        name={`objective-${q.id}`}
                                                        value={option}
                                                        checked={isSelected}
                                                        onChange={() => {
                                                            const next = { ...objectiveAnswers, [q.id]: option };
                                                            setObjectiveAnswers(next);
                                                            saveAnswers(next, theoryAnswers);
                                                        }}
                                                        className="sr-only"
                                                    />
                                                    {isSelected
                                                        ? <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden="true" />
                                                        : <Circle className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />}
                                                    <span className={isSelected ? 'font-medium' : ''}>{option}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                    {objectiveAnswers[q.id] !== undefined && (
                                        <div className="sm:pl-8">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => {
                                                    const next = { ...objectiveAnswers };
                                                    delete next[q.id];
                                                    setObjectiveAnswers(next);
                                                    saveAnswers(next, theoryAnswers);
                                                }}
                                            >
                                                Clear selection
                                            </Button>
                                        </div>
                                    )}
                                </fieldset>
                            </li>
                        ))}
                    </ol>
                </section>
            )}

            {/* Theory Questions Section */}
            {TheoryQuestions.length > 0 && (
                <section className="space-y-2" aria-labelledby="theory-heading">
                    <h3 id="theory-heading" className="border-b pb-3 text-lg font-semibold">Written answers</h3>
                    <ol className="divide-y">
                        {TheoryQuestions.map((q, index) => (
                            <li key={q.id} className="space-y-4 py-8">
                                <Label htmlFor={`theory-answer-${q.id}`} className="flex max-w-prose gap-3 text-lg leading-normal font-semibold">
                                    <span className="tabular-nums text-muted-foreground">{index + 1}.</span>
                                    <span>{q.question}</span>
                                </Label>
                                <div className="space-y-2 sm:pl-8">
                                    <textarea
                                        id={`theory-answer-${q.id}`}
                                        rows={5}
                                        className="w-full resize-y rounded border border-input bg-card p-4 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                        placeholder="Write your answer"
                                        value={theoryAnswers[q.id] || ''}
                                        onChange={(e) => setTheoryAnswers({ ...theoryAnswers, [q.id]: e.target.value })}
                                        onBlur={() => saveAnswers()}
                                    />
                                    {(theoryAnswers[q.id] ?? '') !== '' && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => {
                                                const next = { ...theoryAnswers };
                                                delete next[q.id];
                                                setTheoryAnswers(next);
                                                saveAnswers(objectiveAnswers, next);
                                            }}
                                        >
                                            Clear answer
                                        </Button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ol>
                </section>
            )}

            {message && (
                <p className="text-sm text-muted-foreground" role="status" aria-live="polite">{message}</p>
            )}
        </div>
    );
}
