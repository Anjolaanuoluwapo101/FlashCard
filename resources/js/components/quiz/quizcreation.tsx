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
          value={passcode}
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
          value={passcode}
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
      <div>
        <Label htmlFor="timeLimit">Time Limit (minutes, optional)</Label>
        <Input
          id="timeLimit"
          type="number"
          min={1}
          value={timeLimit}
          onChange={e => setTimeLimit(e.target.value === '' ? '' : Number(e.target.value))}
          placeholder="Enter time limit in minutes"
        />
      </div>
      <Button onClick={createQuiz} disabled={loading}>
        {loading ? 'Creating...' : 'Create Quiz'}
      </Button>
      {message && <p className="text-green-600 mt-2">{message}</p>}
    </div>
  );
}
