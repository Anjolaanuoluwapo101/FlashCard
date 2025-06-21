import { useState, FormEvent, useEffect } from "react";
import { Button } from '@/components/ui/button';

interface ObjectiveQuestion {
    id: number; // each question has a unique id 
    file_chunk_question_id: number; // the id of the file chunk this question belongs to..very important
    question: string;
    answer: string;
    options?: string[];
}

interface TheoryQuestion {
    id: number; // each question has a unique id
    file_chunk_question_id: number; // the id of the file chunk this question belongs to..very important
    question: string;
    answer: string;
}

type QuizData = {
    id: number;
    title: string;
    description: string;
    link_id: string;
    question_format: string;
    time_limit: number | null;
    start_time: string;
    end_time: string;
} | false; // if false, it means the quiz data is not available yet



    /**
     * Renders a list of questions for a file chunk.
     * @param {ObjectiveQuestion[]} ObjectiveQuestions - an array of objective questions
     * @param {TheoryQuestion[]} TheoryQuestions - an array of theory questions
     * @param {boolean} loading - true if the questions are being loaded, false otherwise
     * @param {number} page - the current page number
     * @param {number} totalQuestions - the total number of questions
     * @param {boolean} hasNextPage - true if there is a next page, false otherwise
     * @param {boolean} hasPrevPage - true if there is a previous page, false otherwise
     * @param {(page: number) => void} fetchPageQuestions - a function to fetch the questions for a given page number
     * @param {QuizData} quizData - the data related to the quiz (id, title, description, link_id, question_format, time_limit, start_time, end_time)
     * @returns {JSX.Element}
     */
export default function Questions({ ObjectiveQuestions = [], TheoryQuestions = [], loading = false, page = 1, totalQuestions = 0, hasNextPage = false, hasPrevPage = false, fetchPageQuestions , quizData = false }: { ObjectiveQuestions?: ObjectiveQuestion[], TheoryQuestions?: TheoryQuestion[], loading?: boolean, page?: number, totalQuestions?: number, hasNextPage?: boolean, hasPrevPage?: boolean, fetchPageQuestions: (page: number) => void , quizData?: QuizData }) {
    //obtain the file_chunk_id from just one of the question(all questions in the same file chunk will have the same file_chunk_id)
    const fileChunkId = ObjectiveQuestions.length > 0 ? ObjectiveQuestions[0].file_chunk_question_id : (TheoryQuestions.length > 0 ? TheoryQuestions[0].file_chunk_question_id : null);
    if (fileChunkId == null) {
        return <div className="text-red-500">No questions available. </div>;
    }



    //For the objective questions,we will save the selected answer
    const [objectiveAnswers, setObjectiveAnswers] = useState<Record<number, string>>({});
    //For the theory questions,we will save the answer
    const [theoryAnswers, setTheoryAnswers] = useState<Record<number, string>>({});
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setMessage('');
        try {
            const response = await fetch('/submit-answers', {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({
                    file_chunk_question_id: fileChunkId,
                    objectiveAnswers,
                    theoryAnswers,
                }),
            });
            if (response.ok) {
                setMessage('Answers submitted successfully!');
            } else {
                setMessage('Failed to submit answers.');
            }
        } catch (err) {
            setMessage('An error occurred while submitting answers.');
        }
        setSubmitting(false);
    };


    // Helper to load draft answers for a quiz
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

    // Load draft answers on mount (or when quizId changes)
    useEffect(() => {
        //check if questions has  been received
        if (ObjectiveQuestions.length === 0 && TheoryQuestions.length === 0) {
            return;
        }
        loadDraftAnswers(quizData ? quizData.id : null);
    }, [fileChunkId]);

    const saveAnswers = () => {
        console.log(quizData);
        if(quizData === false) {
            setMessage('Quiz data not available for saving draft.');
            return;
        }
        fetch('/draft/save', {
            method: 'POST',
            headers: {
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                'Accept': 'application/json',
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
                quiz_id: quizData ? quizData.id : null,
                objectiveAnswers,
                theoryAnswers,
            }),
        })
            .then(res => res.json())
            .then(data => {
                if (data.success) setMessage('Draft saved.');
            });
    }

    const nextPage = () => {
        if (hasNextPage) {
            fetchPageQuestions(page + 1);
        }
    };
    const prevPage = () => {
        if (hasPrevPage) {
            fetchPageQuestions(page - 1);
        }
    };
    return (
        <form className="space-y-4" onSubmit={handleSubmit}>
            {/* Display the right header */}
            {ObjectiveQuestions.length > 0 && (
                <h2 className="text-lg font-semibold">Objective Questions</h2>
            )}
            {TheoryQuestions.length > 0 && (
                <h2 className="text-lg font-semibold">Theory Questions</h2>
            )}
            {ObjectiveQuestions.map((q, index) => (
                <div key={q.id} className="p-4 border rounded-md">
                    <p className="font-medium">{q.question}</p>
                    {q.options && q.options.map((option, i) => (
                        <div key={i} className="ml-4">
                            <input type="radio" name={`objective-${q.id}`} onChange={() => {
                                setObjectiveAnswers({
                                    ...objectiveAnswers,
                                    [q.id]: option
                                });
                            }}
                                onBlur={() => {
                                    saveAnswers();
                                }}
                                value={option} id={`objective-${q.id}-${i}`}
                                checked={objectiveAnswers[q.id] === option ? true : false}
                            />
                            <label htmlFor={`objective-${q.id}-${i}`} className="ml-2">{option}</label>
                        </div>
                    ))}
                    <Button
                        type="button"
                        className="mt-2 text-sm  hover:underline"
                        value="clear selection"
                        onClick={() => {
                            let tempObjectiveAnswers = { ...objectiveAnswers };
                            delete tempObjectiveAnswers[q.id];
                            setObjectiveAnswers(tempObjectiveAnswers);
                            const radioButtons = document.querySelectorAll(`input[name="objective-${q.id}"]`);
                            radioButtons.forEach((radio) => {
                                (radio as HTMLInputElement).checked = false;
                            });
                        }}
                    >
                        Clear Selection
                    </Button>
                </div>
            ))}
            {TheoryQuestions.map((q, index) => (
                <div key={q.id} className="p-4 border rounded-md">
                    <p className="font-medium">{q.question}</p>
                    <textarea
                        id={`theory-answer-${q.id}`}
                        rows={3}
                        className="w-full mt-2 p-2 border rounded-md"
                        placeholder="Your answer here..."
                        value={theoryAnswers[q.id] || ''}
                        onChange={(e) => {
                            setTheoryAnswers({
                                ...theoryAnswers,
                                [q.id]: e.target.value
                            });
                        }}
                        //focus out
                        onBlur={() => {
                            saveAnswers();
                        }}
                    />
                    <Button
                        type="button"
                        className="mt-2 text-sm  hover:underline"
                        onClick={() => {
                            let tempTheoryAnswers = { ...theoryAnswers };
                            delete tempTheoryAnswers[q.id];
                            setTheoryAnswers(tempTheoryAnswers);
                            const textarea = document.getElementById(`theory-answer-${q.id}`) as HTMLTextAreaElement;
                            if (textarea) {
                                textarea.value = '';
                            }
                        }}
                    >
                        Clear Answer
                    </Button>
                </div>
            ))}
            
            <div className="flex justify-between mt-4">
                <Button type="button" onClick={prevPage} disabled={!hasPrevPage || loading}>
                    Previous
                </Button>
                {hasNextPage && (
                    <Button type="button" onClick={nextPage} disabled={loading}>
                        Next
                    </Button>
                )}
                {!hasNextPage && (
                    <Button disabled={loading} onClick={() => alert('Quiz completed!')}>Finish</Button>
                )}
            </div>
            {message && <div className="text-green-600 mt-2">{message}</div>}
        </form>
    );
}