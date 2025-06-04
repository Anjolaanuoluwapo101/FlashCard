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



export default function Questions({ ObjectiveQuestions = [], TheoryQuestions = [], loading = false, chunkIndex = 0, totalChunks = 0, fetchChunkQuestions }: { ObjectiveQuestions?: ObjectiveQuestion[], TheoryQuestions?: TheoryQuestion[], loading?: boolean, chunkIndex?: number, totalChunks?: number,  fetchChunkQuestions: (index: number) => void  }) {

    //obtain the file_chunk_id from just one of the question(all questions in the same file chunk will have the same file_chunk_id)
    const fileChunkId = ObjectiveQuestions.length > 0 ? ObjectiveQuestions[0].file_chunk_question_id : (TheoryQuestions.length > 0 ? TheoryQuestions[0].file_chunk_question_id : null);
    const itObjectiveQuestions = ObjectiveQuestions.length > 0 ? true : false; //if there are no objective questions, then it is a theory question
    const itTheoryQuestions = TheoryQuestions.length > 0 ? true : false; //if there are no theory questions, then it is an objective question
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


    // Load draft answers on mount (or when fileChunkId changes)
    useEffect(() => {
        //check if questions has  been received
        if (ObjectiveQuestions.length === 0 && TheoryQuestions.length === 0) {
            return;
        }
        // If no fileChunkId, do not fetch draft
        if (!fileChunkId) return;
        fetch(`/draft/load?file_chunk_question_id=${fileChunkId}`, {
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
    }, [fileChunkId]);

    // Auto-save draft on answer change (debounced)
    useEffect(() => {
        //check if questions has  been received
        if (ObjectiveQuestions.length === 0 && TheoryQuestions.length === 0) {
            return;
        }
        if (!fileChunkId) return;
        const timeout = setTimeout(() => {
            fetch('/draft/save', {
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
            })
                .then(res => res.json())
                .then(data => {
                    if (data.success) setMessage('Draft saved.');
                });
        }, 800); // 800ms debounce
        return () => clearTimeout(timeout);
    }, [objectiveAnswers, theoryAnswers, fileChunkId]);

    const nextChunk = () => {
        if (chunkIndex + 1 < totalChunks) {
            fetchChunkQuestions(chunkIndex + 1);
        }
    };

    const prevChunk = () => {
        if (chunkIndex > 0) {
            fetchChunkQuestions(chunkIndex - 1);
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
                            }} value={option} id={`objective-${q.id}-${i}`}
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
            {/* <Button type="submit" disabled={submitting} className="mt-4">
                {submitting ? 'Submitting...' : 'Submit Answers'}
            </Button> */}

            <div className="flex justify-between mt-4">
                <Button onClick={prevChunk} disabled={chunkIndex === 0 || loading}>
                    Previous
                </Button>
                {/* Example: Render a Finish button if on the last chunk */}
                {(chunkIndex + 1 > 0 && chunkIndex + 1 < totalChunks) && (
                    <Button onClick={nextChunk} disabled={loading}>
                        Next
                    </Button>
                )}
                {(chunkIndex + 1 === totalChunks) && (
                    <Button disabled={loading} onClick={() => alert('Quiz completed!')}>Finish</Button>
                )}
            </div>
            {message && <div className="text-green-600 mt-2">{message}</div>}
        </form>
    );
}