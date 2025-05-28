import { Head } from '@inertiajs/react';
import { useState, FormEvent } from 'react';

import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import Questions from '@/components/questions';

// Define types for questions
interface ObjectiveQuestion {
  id: number; // each question has a unique id
  file_chunk_question_id: number; // the id of the file chunk this question belongs to..very important
  question: string;
  answer: string;
  options: string[];
}
interface TheoryQuestion {
  id: number; // each question has a unique id
  file_chunk_question_id: number; // the id of the file chunk this question belongs to..very important
  question: string;
  answer: string;
}

interface Chunk {
  questions: ObjectiveQuestion[] | TheoryQuestion[];
  start: number;
  stop: number;
  format: string;
}

export default function FileQuestions() {
  const [form, setForm] = useState({
    hash: '',
    format: 'objective',
    start_position: 0,
  });
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState('');
  const [questions, setQuestions] = useState<Chunk | null>(null);
  
  // This can be used to show a loading state or prevent multiple submissions
  const [loaded, setLoaded] = useState(false);

  // const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    setMessage('');
    setQuestions(null);
    try {
      const response = await fetch(route('file.getQuestions'), {
        method: 'POST',
        headers: {
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        credentials: 'same-origin', // Ensures cookies are sent for CSRF validation
        body: JSON.stringify(form),
      });
      const data = await response.json();
      setMessage('Questions fetched successfully.');

      //Get the response code 
      if (response.status == 404) {
        if (data.code == 3) {
          setMessage('Questions could not be generated. Please try again later.');
        }
        else if (data.code == 5) {
          setMessage('End of file reached. No more questions available.');
        }
        else if (data.code == 7) {
          setMessage('This file could not be found.It may have been deleted or never existed.');
        }
      } else if (response.status == 200) {
        // If the response is successful, set the questions
        setQuestions(data.chunk);
      }

    } catch (err) {
      setMessage('An error occurred while fetching questions.' + err);
    }
    setProcessing(false);
  };

  return (
    <AuthLayout title="Get Questions" description="Fetch questions based on file hash and format">
      <Head title="Get Questions" />
      <form onSubmit={submit} className="flex flex-col gap-6">
        <div className="grid gap-2">
          <Label htmlFor="hash">File Hash</Label>
          <Input
            id="hash"
            name="hash"
            type="text"
            value={form.hash}
            onChange={(e) => setForm({ ...form, hash: e.target.value })}
            required
            disabled={processing}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="format">Format</Label>
          <select
            id="format"
            name="format"
            value={form.format}
            onChange={(e) => setForm({ ...form, format: e.target.value })}
            disabled={processing}
            className="border rounded px-2 py-1"
            required
          >
            <option value="objective">Objective</option>
            <option value="theory">Theory</option>
          </select>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="start_position">Start Position</Label>
          <Input
            id="start_position"
            name="start_position"
            type="number"
            min={0}
            value={form.start_position}
            onChange={(e) => setForm({ ...form, start_position: Number(e.target.value) })}
            disabled={processing}
          />
        </div>

        <Button type="submit" disabled={processing}>
          {processing ? 'Fetching...' : 'Get Questions'}
        </Button>
        {message && <p className="text-green-600">{message}</p>}
      </form>
      {questions != null && questions.questions.length > 0 && (
        questions.format === 'objective' ? (
          <Questions ObjectiveQuestions={questions.questions as ObjectiveQuestion[]} />
        ) : (
          <Questions TheoryQuestions={questions.questions as TheoryQuestion[]} />
        )
      )}
    </AuthLayout>
  );
}
