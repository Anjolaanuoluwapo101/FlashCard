import { useState, FormEvent, useEffect } from "react";
import { Button } from '@/components/ui/button';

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

/**
 * React component to render a list of questions for a file chunk.
 * Supports both objective (multiple choice) and theory (open-ended) questions.
 * Handles answer selection, draft saving, pagination, and submission.
 * 
 * @param {Object} props - Component props
 * @param {ObjectiveQuestion[]} props.ObjectiveQuestions - Array of objective questions
 * @param {TheoryQuestion[]} props.TheoryQuestions - Array of theory questions
 * @param {boolean} props.loading - Loading state for questions
 * @param {number} props.page - Current page number
 * @param {number} props.totalQuestions - Total number of questions available
 * @param {boolean} props.hasNextPage - Whether there is a next page of questions
 * @param {boolean} props.hasPrevPage - Whether there is a previous page of questions
 * @param {(page: number) => void} props.fetchPageQuestions - Function to fetch questions for a given page
 * @param {QuizData} props.quizData - Metadata about the quiz
 * @returns {JSX.Element} The rendered questions form
 */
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
    // Extract the file chunk ID from the first question (all questions belong to the same chunk)
    const fileChunkId = ObjectiveQuestions.length > 0
        ? ObjectiveQuestions[0].file_chunk_question_id
        : (TheoryQuestions.length > 0 ? TheoryQuestions[0].file_chunk_question_id : null);

    // If no questions are available, display an error message
    if (fileChunkId == null) {
        return <div className="text-red-500">No questions available. </div>;
    }

    // State to store selected answers for objective questions (keyed by question ID)
    const [objectiveAnswers, setObjectiveAnswers] = useState<Record<number, string>>({});
    // State to store answers for theory questions (keyed by question ID)
    const [theoryAnswers, setTheoryAnswers] = useState<Record<number, string>>({});
    // State to display messages to the user (e.g., submission status)
    const [message, setMessage] = useState('');
    // State to track if the form is currently submitting
    const [submitting, setSubmitting] = useState(false);

    /**
     * Handles form submission to send answers to the server.
     * Prevents default form submission, sends POST request with answers,
     * and updates message state based on response.
     */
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

    /**
     * Loads draft answers for the given quiz ID from the server.
     * Updates the objective and theory answers state if draft data is found.
     * @param {number | null} quizId - The ID of the quiz to load drafts for
     */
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

    // Load draft answers when component mounts or when fileChunkId changes
    useEffect(() => {
        // Only load drafts if questions are available
        if (ObjectiveQuestions.length === 0 && TheoryQuestions.length === 0) {
            return;
        }
        loadDraftAnswers(quizData ? quizData.id : null);
    }, [fileChunkId]);

    /**
     * Saves the current answers as a draft to the server.
     * Displays a message if quiz data is not available.
     */
    const saveAnswers = () => {
        if (quizData === false) {
            setMessage('Quiz data not available for saving draft.');
            return;
        }
        if (onDraftSaving) onDraftSaving();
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
                if (onDraftSaved) onDraftSaved();
            })
            .catch(() => {
                if (onDraftSaved) onDraftSaved();
            });
    }

    // Navigate to the next page of questions if available
    const nextPage = () => {
        if (hasNextPage) {
            fetchPageQuestions(page + 1);
        }
    };

    // Navigate to the previous page of questions if available
    const prevPage = () => {
        if (hasPrevPage) {
            fetchPageQuestions(page - 1);
        }
    };

    return (
        <form className="space-y-4" onSubmit={handleSubmit}>
            {/* Display header for objective questions if any */}
            {ObjectiveQuestions.length > 0 && (
                <h2 className="text-lg font-semibold">Objective Questions</h2>
            )}
            {/* Display header for theory questions if any */}
            {TheoryQuestions.length > 0 && (
                <h2 className="text-lg font-semibold">Theory Questions</h2>
            )}
            {/* Render each objective question with options */}
            {ObjectiveQuestions.map((q) => (
                <div key={q.id} className="p-4 border rounded-md">
                    <p className="font-medium">{q.question}</p>
                    {q.options && q.options.map((option, i) => (
                        <div key={i} className="ml-4">
                            <input
                                type="radio"
                                name={`objective-${q.id}`}
                                onChange={() => {
                                    setObjectiveAnswers({
                                        ...objectiveAnswers,
                                        [q.id]: option
                                    });
                                }}
                                onBlur={() => {
                                    saveAnswers();
                                }}
                                value={option}
                                id={`objective-${q.id}-${i}`}
                                checked={objectiveAnswers[q.id] === option}
                            />
                            <label htmlFor={`objective-${q.id}-${i}`} className="ml-2">{option}</label>
                        </div>
                    ))}
                    {/* Button to clear selected answer for this question */}
                    <Button
                        type="button"
                        className="mt-2 text-sm hover:underline"
                        value="clear selection"
                        onClick={() => {
                            let tempObjectiveAnswers = { ...objectiveAnswers };
                            delete tempObjectiveAnswers[q.id];
                            setObjectiveAnswers(tempObjectiveAnswers);
                            // Uncheck all radio buttons for this question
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
            {/* Render each theory question with a textarea for answer input */}
            {TheoryQuestions.map((q) => (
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
                        // Save draft on focus out
                        onBlur={() => {
                            saveAnswers();
                        }}
                    />
                    {/* Button to clear the answer for this question */}
                    <Button
                        type="button"
                        className="mt-2 text-sm hover:underline"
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

            {/* Pagination buttons for navigating between question pages */}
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
                    <Button disabled={loading} onClick={() => alert('Quiz completed!')}>
                        Finish
                    </Button>
                )}
            </div>
            {/* Display any messages such as submission or draft status */}
            {message && <div className="text-green-600 mt-2">{message}</div>}
        </form>
    );
}
