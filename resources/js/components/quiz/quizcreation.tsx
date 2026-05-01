import { useState } from 'react';
import AuthLayout from '@/layouts/auth-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface QuizCreationProps {
  chunkIds: number[];
  onQuizCreated: (quizLink: string) => void;
}

export default function QuizCreation({ chunkIds, onQuizCreated }: QuizCreationProps) {
  const [passcode, setPasscode] = useState('');
  const [questionFormat, setQuestionFormat] = useState<'objective' | 'theory' | 'mixed'>('objective');
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDescription, setQuizDescription] = useState('');
  const [timeLimit, setTimeLimit] = useState<number | ''>('');
  const [pointsPerQuestion, setPointsPerQuestion] = useState<number>(1);
  const [negativeMarking, setNegativeMarking] = useState<boolean>(false);
  const [negativePointsPerQuestion, setNegativePointsPerQuestion] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const createQuiz = async () => {
    if (chunkIds.length === 0) {
      setMessage('Please select at least one chunk.');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      const response = await fetch('/quiz/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
        credentials: 'include',
        body: JSON.stringify({
          chunk_ids: chunkIds,
          passcode: passcode || null,
          question_format: questionFormat,
          title: quizTitle,
          description: quizDescription,
          time_limit: timeLimit === '' ? null : timeLimit,
          points_per_question: pointsPerQuestion,
          negative_marking: negativeMarking,
          negative_points_per_question: negativeMarking ? negativePointsPerQuestion : 0,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        setMessage('Quiz created successfully.');
        onQuizCreated(data.quiz.link_id);
      } else {
        setMessage(data.message || 'Failed to create quiz.');
      }
    } catch (error) {
      setMessage('Error creating quiz.');
    }
    setLoading(false);
  };

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <div>
        <Label htmlFor="title">Quiz Title</Label>
        <Input
          id="title"
          type="text"
          value={quizTitle}
          onChange={e => setQuizTitle(e.target.value)}
          placeholder="Enter quiz title"
          className="mb-2"
        />
      </div>
      <div>
        <Label htmlFor="description">Quiz Description</Label>
        <Input
          id="description"
          type="text"
          value={quizDescription}
          onChange={e => setQuizDescription(e.target.value)}
          placeholder="Enter quiz description"
          className="mb-2"
        />
      </div>
      <div>
        <Label htmlFor="passcode">Passcode (optional)</Label>
        <Input
          id="passcode"
          type="text"
          value={passcode}
          onChange={e => setPasscode(e.target.value)}
          placeholder="Enter passcode to protect quiz"
        />
      </div>
      <div>
        <Label htmlFor="questionFormat">Question Format</Label>
        <select
          id="questionFormat"
          value={questionFormat}
          onChange={e => setQuestionFormat(e.target.value as any)}
          className="border rounded px-2 py-1 w-full"
        >
          <option value="objective">Objective</option>
          <option value="theory">Theory</option>
          <option value="mixed">Mixed</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="timeLimit">Time Limit (mins)</Label>
          <Input
            id="timeLimit"
            type="number"
            min={1}
            value={timeLimit}
            onChange={e => setTimeLimit(e.target.value === '' ? '' : Number(e.target.value))}
            placeholder="No limit"
          />
        </div>
        <div>
          <Label htmlFor="pointsPerQuestion">Points per Question</Label>
          <Input
            id="pointsPerQuestion"
            type="number"
            min={1}
            value={pointsPerQuestion}
            onChange={e => setPointsPerQuestion(Number(e.target.value))}
          />
        </div>
      </div>
      <div className="space-y-2 border p-3 rounded-md">
        <div className="flex items-center space-x-2">
          <input
            type="checkbox"
            id="negativeMarking"
            checked={negativeMarking}
            onChange={e => setNegativeMarking(e.target.checked)}
            className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-300 focus:ring focus:ring-blue-200 focus:ring-opacity-50"
          />
          <Label htmlFor="negativeMarking">Enable Negative Marking</Label>
        </div>
        {negativeMarking && (
          <div>
            <Label htmlFor="negativePointsPerQuestion">Deduction per Wrong Answer</Label>
            <Input
              id="negativePointsPerQuestion"
              type="number"
              min={0}
              value={negativePointsPerQuestion}
              onChange={e => setNegativePointsPerQuestion(Number(e.target.value))}
              placeholder="Enter points to deduct"
            />
          </div>
        )}
      </div>
      <Button onClick={createQuiz} disabled={loading} className="w-full">
        {loading ? 'Creating...' : 'Create Quiz'}
      </Button>
      {message && <p className="text-green-600 mt-2 text-center">{message}</p>}
    </div>
  );
}
