import React, { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';

interface quiz {
  id: number;
  title: string;
  description?: string;
  link_id: string;
  created_at: string;
  time_limit?: number;
  start_time?: string;
  end_time?: string;
  question_format?: string;
}

interface ProgressUpdate {
  processed: number;
  total: number;
  chunk_id_just_processed: number;
  status: string;
}

export default function QuizzesList() {
  //This component lists all the quizzes created by the user
  //First it gets those quizzes from the server
  const [quizzes, setQuizzes] = useState<quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [progressMap, setProgressMap] = useState<{ [key: string]: ProgressUpdate[] }>({});
  const [doneMap, setDoneMap] = useState<{ [key: string]: boolean }>({});
  const [errorMap, setErrorMap] = useState<{ [key: string]: string | null }>({});
  const [generatingQuizLinkId, setGeneratingQuizLinkId] = useState<string | null>(null);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState<quiz | null>(null);


  useEffect(() => {
    const fetchQuizzes = async () => {
      try {
        const response = await fetch(route('quiz.getAll'), {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          },
          credentials: 'include',
        });
        if (!response.ok) {
          throw new Error('Failed to fetch quizzes');
        }
        const data = await response.json();
        setQuizzes(data.quizzes);
        // Fetch progress for each quiz
        // data.quizzes.forEach((quiz: quiz) => {
        //   fetch(`/quiz/generate/progress/${quiz.link_id}`, {
        //     method: 'GET',
        //     headers: {
        //       'Accept': 'application/json',
        //       'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        //     },
        //     credentials: 'include',
        //   })
        //   .then(res => res.json())
        //   .then(res => {
        //     if (res.progress && res.progress.length > 0) {
        //       setProgressMap(prev => ({ ...prev, [quiz.link_id]: res.progress }));
        //       // If progress is complete, mark as done
        //       const last = res.progress[res.progress.length - 1];
        //       if (last && last.processed === last.total) {
        //         setDoneMap(prev => ({ ...prev, [quiz.link_id]: true }));
        //       }
        //     }
        //   });
        // });
      } catch (error) {
        console.error('Error fetching quizzes:', error);
        setError('Failed to load quizzes. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchQuizzes();
  }, []);

  const handleGenerate = (quiz: quiz) => {
    if (!confirm('Are you sure you want to generate questions for this quiz?')) return;
    setGeneratingQuizLinkId(quiz.link_id);
    setProgressMap((prev) => ({ ...prev, [quiz.link_id]: [] }));
    setDoneMap((prev) => ({ ...prev, [quiz.link_id]: false }));
    setErrorMap((prev) => ({ ...prev, [quiz.link_id]: null }));

    (async () => {
      try {
        const response = await fetch(`/quiz/generate/questions/${quiz.link_id}`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          },
          credentials: 'include',
        });
        if (!response.body) {
          setErrorMap((prev) => ({ ...prev, [quiz.link_id]: 'No response body' }));
          setGeneratingQuizLinkId(null);
          return;
        }

        const reader = response.body.getReader();
        let buffer = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += new TextDecoder().decode(value);

          // Split on newlines (since backend sends each JSON with \n)
          let lines = buffer.split('\n');
          // Keep the last line in buffer (it may be incomplete)
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const json = JSON.parse(line);
              if (json.progress) {
                setProgressMap((prev) => ({ ...prev, [quiz.link_id]: json.progress }));
                const last = json.progress[json.progress.length - 1];
                if (last && last.processed === last.total) {
                  setDoneMap((prev) => ({ ...prev, [quiz.link_id]: true }));
                  setGeneratingQuizLinkId(null);
                }
              }
              if (json.message) {
                setDoneMap((prev) => ({ ...prev, [quiz.link_id]: true }));
                setGeneratingQuizLinkId(null);
              }
            } catch (e) {
              // Ignore parse errors for incomplete lines
            }
          }
        }
      } catch (err: any) {
        setErrorMap((prev) => ({ ...prev, [quiz.link_id]: 'Error: ' + (err?.message || 'Unknown error') }));
        setGeneratingQuizLinkId(null);
      }
    })();
  };

  const handleViewMeta = (quiz: quiz) => {
    setSelectedQuiz(quiz);
    setMetaModalOpen(true);
  };

  const handleOpenQuiz = (quiz: quiz) => {
    router.get(`/quiz/attempt/${quiz.link_id}`);
  };

  // Render the list of quizzes,each with button to generate all questions for the quiz and delete that particular quiz
  if (loading) {
    return <div>Loading quizzes...</div>;
  }
  if (error) {
    return <div className="text-red-500">{error}</div>;
  }
  return (
    <div className="max-w-2xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Your Quizzes</h1>
      <ul className="space-y-4">
        {quizzes.map((quiz) => (
          <li key={quiz.id} className="border p-4 rounded-lg shadow-sm">
            <h2 className="text-xl font-semibold">{quiz.title}</h2>
            <p className="text-gray-600">Created on: {new Date(quiz.created_at).toLocaleDateString()}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                onClick={() => handleGenerate(quiz)}
                className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
                disabled={!!generatingQuizLinkId}
              >
                Generate Questions
              </button>
              <button
                onClick={() => handleViewMeta(quiz)}
                className="bg-indigo-500 text-white px-4 py-2 rounded hover:bg-indigo-600"
              >
                View Meta
              </button>
              <button
                onClick={() => handleOpenQuiz(quiz)}
                className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600"
              >
                Open Quiz
              </button>
              <button
                onClick={() => {
                  if (confirm('Are you sure you want to delete this quiz?')) {
                    fetch(route('quiz.delete', { id: quiz.id }), {
                      method: 'DELETE',
                      headers: {
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                      },
                      credentials: 'include',
                    })
                    .then((response) => response.json())
                    .then((data) => {
                      if (data.success) {
                        setQuizzes(quizzes.filter((q) => q.id !== quiz.id));
                      } else {
                        alert('Failed to delete quiz.');
                      }
                    });
                  }
                }}
                className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
              >
                Delete Quiz
              </button>
            </div>
            {/* Inline progress UI */}
            {progressMap[quiz.link_id] && progressMap[quiz.link_id].length > 0 && (
              <div className="p-4 border rounded-md max-w-xl mx-auto mt-4">
                <h2 className="text-lg font-semibold mb-2">Quiz Generation Progress</h2>
                <ul className="mb-2">
                  {progressMap[quiz.link_id].map((update, idx) => (
                    <li key={update.chunk_id_just_processed} className="text-sm">
                      Chunk {idx + 1} of {update.total}: <span className="text-green-600">{update.status}</span>
                    </li>
                  ))}
                </ul>
                {doneMap[quiz.link_id] && <div className="text-green-700 font-bold">All questions generated successfully!</div>}
                {errorMap[quiz.link_id] && <div className="text-red-600">{errorMap[quiz.link_id]}</div>}
                {!doneMap[quiz.link_id] && !errorMap[quiz.link_id] && (
                  <div className="text-blue-600">Generating questions... Please wait.</div>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* Metadata Modal */}
      {metaModalOpen && selectedQuiz && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Quiz Metadata</h2>
            <div className="space-y-2 text-sm">
              <p><strong>Title:</strong> {selectedQuiz.title}</p>
              {selectedQuiz.description && (
                <p><strong>Description:</strong> {selectedQuiz.description}</p>
              )}
              {selectedQuiz.question_format && (
                <p><strong>Format:</strong> {selectedQuiz.question_format}</p>
              )}
              {selectedQuiz.time_limit && (
                <p><strong>Time Limit:</strong> {selectedQuiz.time_limit} minutes</p>
              )}
              {selectedQuiz.start_time && (
                <p><strong>Start Time:</strong> {new Date(selectedQuiz.start_time).toLocaleString()}</p>
              )}
              {selectedQuiz.end_time && (
                <p><strong>End Time:</strong> {new Date(selectedQuiz.end_time).toLocaleString()}</p>
              )}
              <p><strong>Created:</strong> {new Date(selectedQuiz.created_at).toLocaleString()}</p>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setMetaModalOpen(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
