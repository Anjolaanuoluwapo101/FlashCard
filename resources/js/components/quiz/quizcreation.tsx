import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { csrfHeaders } from '@/lib/csrf';

type QuestionFormat = 'objective' | 'theory' | 'mixed';

interface QuizCreationProps {
  chunkIds: number[];
  onQuizCreated: (quizLink: string) => void;
}

const DEFAULT_POINTS_PER_QUESTION = 1;

export default function QuizCreation({ chunkIds, onQuizCreated }: QuizCreationProps) {
  const [passcode, setPasscode] = useState('');
  const [questionFormat, setQuestionFormat] = useState<QuestionFormat>('objective');
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDescription, setQuizDescription] = useState('');
  const [timeLimit, setTimeLimit] = useState<number | ''>('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [pointsPerQuestion, setPointsPerQuestion] = useState<number>(DEFAULT_POINTS_PER_QUESTION);
  const [negativeMarking, setNegativeMarking] = useState<boolean>(false);
  const [negativePointsPerQuestion, setNegativePointsPerQuestion] = useState<number>(0);
  const [allowRetake, setAllowRetake] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return null;
    return dateStr.replace('T', ' ') + ':00';
  };

  const fail = (text: string) => {
    setFailed(true);
    setMessage(text);
  };

  const createQuiz = async () => {
    if (chunkIds.length === 0) {
      fail('Please select at least one section.');
      return;
    }
    setLoading(true);
    setMessage('');
    setFailed(false);
    try {
      const response = await fetch('/quiz/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...csrfHeaders(),
        },
        credentials: 'include',
        body: JSON.stringify({
          chunk_ids: chunkIds,
          passcode: passcode || null,
          question_format: questionFormat,
          title: quizTitle,
          description: quizDescription,
          time_limit: timeLimit === '' ? null : timeLimit,
          start_time: formatDateTime(startTime),
          end_time: formatDateTime(endTime),
          points_per_question: pointsPerQuestion,
          negative_marking: negativeMarking,
          negative_points_per_question: negativeMarking ? negativePointsPerQuestion : 0,
          allow_retake: allowRetake,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        setMessage('Quiz created.');
        onQuizCreated(data.quiz.link_id);
      } else {
        fail(data.message || 'Could not create the quiz.');
      }
    } catch (error) {
      console.error('Quiz creation failed:', error);
      fail('Something went wrong creating the quiz. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-10">
      <fieldset className="space-y-4">
        <legend className="mb-2 border-b pb-2 text-lg font-semibold w-full">About the quiz</legend>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" type="text" value={quizTitle} onChange={e => setQuizTitle(e.target.value)} placeholder="e.g. Midterm physics review" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="questionFormat">Question format</Label>
            <Select value={questionFormat} onValueChange={(val: QuestionFormat) => setQuestionFormat(val)}>
              <SelectTrigger id="questionFormat">
                <SelectValue placeholder="Select format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="objective">Objective (multiple choice)</SelectItem>
                <SelectItem value="theory">Theory (open ended)</SelectItem>
                <SelectItem value="mixed">Mixed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Textarea id="description" value={quizDescription} onChange={e => setQuizDescription(e.target.value)} placeholder="What is this quiz about?" className="min-h-20" />
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="startTime">Opens <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="startTime" type="datetime-local" value={startTime} onChange={e => setStartTime(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="endTime">Closes <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="endTime" type="datetime-local" value={endTime} onChange={e => setEndTime(e.target.value)} />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 border-b pb-2 text-lg font-semibold w-full">Scoring and rules</legend>
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="timeLimit">Time limit (minutes)</Label>
            <Input
              id="timeLimit"
              type="number"
              min={1}
              value={timeLimit}
              onChange={e => setTimeLimit(e.target.value === '' ? '' : Number(e.target.value))}
              placeholder="No limit"
              className="tabular-nums"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pointsPerQuestion">Points per question</Label>
            <Input id="pointsPerQuestion" type="number" min={1} value={pointsPerQuestion} onChange={e => setPointsPerQuestion(Number(e.target.value))} className="tabular-nums" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="passcode">Passcode <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="passcode" type="text" value={passcode} onChange={e => setPasscode(e.target.value)} />
          </div>
        </div>

        <div className="divide-y border-y">
          <div className="space-y-3 py-4">
            <div className="flex items-center gap-3">
              <Checkbox id="negativeMarking" checked={negativeMarking} onCheckedChange={(checked) => setNegativeMarking(checked === true)} />
              <Label htmlFor="negativeMarking" className="cursor-pointer">Deduct points for wrong answers</Label>
            </div>
            {negativeMarking && (
              <div className="space-y-2 pl-7">
                <Label htmlFor="negativePointsPerQuestion">Points deducted per wrong answer</Label>
                <Input
                  id="negativePointsPerQuestion"
                  type="number"
                  min={0}
                  step={0.1}
                  value={negativePointsPerQuestion}
                  onChange={e => setNegativePointsPerQuestion(Number(e.target.value))}
                  className="max-w-40 tabular-nums"
                />
              </div>
            )}
          </div>
          <div className="space-y-1 py-4">
            <div className="flex items-center gap-3">
              <Checkbox id="allowRetake" checked={allowRetake} onCheckedChange={(checked) => setAllowRetake(checked === true)} />
              <Label htmlFor="allowRetake" className="cursor-pointer">Allow retakes</Label>
            </div>
            {allowRetake && <p className="pl-7 text-sm text-muted-foreground">Students can take this quiz more than once.</p>}
          </div>
        </div>
      </fieldset>

      <div className="space-y-3">
        <Button onClick={createQuiz} disabled={loading} size="lg" className="min-h-12 w-full sm:w-auto">
          {loading && <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />}
          {loading ? 'Creating quiz' : 'Create quiz'}
        </Button>
        {message && (
          <p className={`font-medium ${failed ? 'text-destructive' : ''}`} role={failed ? 'alert' : 'status'}>
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
