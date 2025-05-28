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



export default function Questions({ ObjectiveQuestions = [], TheoryQuestions = [] }: { ObjectiveQuestions?: ObjectiveQuestion[], TheoryQuestions?: TheoryQuestion[] }) {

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

    //   useEffect(() => {
    //     // Reset answers when questions change
    //     setObjectiveAnswers({});
    //     setTheoryAnswers({});
    //     setMessage('');
    // }, [ObjectiveQuestions, TheoryQuestions]);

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
                credentials: 'same-origin',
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
        if(ObjectiveQuestions.length === 0 && TheoryQuestions.length === 0) {
            return;
        }

        // If no fileChunkId, do not fetch draft
        if (!fileChunkId) return;
        fetch(`/draft/load?file_chunk_question_id=${fileChunkId}`, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
            },
            credentials: 'same-origin',
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                if (data.objectiveAnswers) setObjectiveAnswers(data.objectiveAnswers);
                if (data.theoryAnswers) setTheoryAnswers(data.theoryAnswers);
                setMessage('Draft loaded.');

                //Now that draft ia loaded, we can set the answers in the corresponding radio buttons and textareas
                //Set the radio buttons for objective questions

            }
        });
    }, [fileChunkId]);

    // Auto-save draft on answer change (debounced)
    useEffect(() => {
         //check if questions has  been received
        if(ObjectiveQuestions.length === 0 && TheoryQuestions.length === 0) {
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
            credentials: 'same-origin',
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
                                //save the selected answer
                                //we save the selected answer for the corresponding question to the id of question not the index generated by map
                                setObjectiveAnswers({
                                    ...objectiveAnswers,
                                    [q.id]: option
                                });
                            }} value={option} id={`objective-${q.id}-${i}`} />
                            <label htmlFor={`objective-${q.id}-${i}`} className="ml-2">{option}</label>
                        </div>
                    ))}
                    {/* clear selection for a particular question */}
                    <Button
                        type="button"
                        className="mt-2 text-sm  hover:underline"
                        value="clear selection"
                        onClick={() => {
                            //clear the selected answer for the corresponding question in the body to be sent to the server
                            let tempObjectiveAnswers = { ...objectiveAnswers };
                            delete tempObjectiveAnswers[q.id];
                            setObjectiveAnswers(tempObjectiveAnswers);
                            //for debugging purpose
                            console.log(`Cleared answer for question ${q.id}`);
                            console.log(objectiveAnswers);

                            //clear the corresponding radio button selection using the name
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
                        onChange={(e) => {
                            //save the answer for the corresponding question to the id of question not the index generated by map
                            setTheoryAnswers({
                                ...theoryAnswers,
                                [q.id]: e.target.value
                            });
                        }}
                    />
                    {/* clear answer for a particular question */}
                    <Button
                        type="button"
                        className="mt-2 text-sm  hover:underline"
                        onClick={() => {

                            //clear the answer for the corresponding question in the body to be sent to the server
                            let tempTheoryAnswers = { ...theoryAnswers };
                            delete tempTheoryAnswers[q.id];
                            setTheoryAnswers(tempTheoryAnswers);
                            //for debugging purpose
                            console.log(`Cleared answer for theory question ${q.id}`);
                            console.log(theoryAnswers);

                            //clear the corresponding textarea value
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
            <Button type="submit" disabled={submitting} className="mt-4">
                {submitting ? 'Submitting...' : 'Submit Answers'}
            </Button>
            {message && <div className="text-green-600 mt-2">{message}</div>}
        </form>
    );
}