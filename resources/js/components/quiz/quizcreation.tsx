import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Settings2, Trophy, Clock, Lock, FileQuestion } from 'lucide-react';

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
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [pointsPerQuestion, setPointsPerQuestion] = useState<number>(1);
  const [negativeMarking, setNegativeMarking] = useState<boolean>(false);
  const [negativePointsPerQuestion, setNegativePointsPerQuestion] = useState<number>(0);
  const [allowRetake, setAllowRetake] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return null;
    return dateStr.replace('T', ' ') + ':00';
  };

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
    <div className="space-y-8">
      {/* Basic Info Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Settings2 className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">General Information</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
                <Label htmlFor="title" className="font-bold text-slate-700">Quiz Title</Label>
                <Input
                    id="title"
                    type="text"
                    value={quizTitle}
                    onChange={e => setQuizTitle(e.target.value)}
                    placeholder="e.g. Midterm Physics Review"
                    className="border-slate-200 focus:ring-primary h-11"
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="questionFormat" className="font-bold text-slate-700">Question Format</Label>
                <Select value={questionFormat} onValueChange={(val: any) => setQuestionFormat(val)}>
                    <SelectTrigger className="h-11 border-slate-200">
                        <SelectValue placeholder="Select format" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="objective">Objective (MCQ)</SelectItem>
                        <SelectItem value="theory">Theory (Open Ended)</SelectItem>
                        <SelectItem value="mixed">Mixed Format</SelectItem>
                    </SelectContent>
                </Select>
            </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
                <Label htmlFor="startTime" className="font-bold text-slate-700">Active From (Optional)</Label>
                <Input
                    id="startTime"
                    type="datetime-local"
                    value={startTime}
                    onChange={e => setStartTime(e.target.value)}
                    className="border-slate-200 focus:ring-primary h-11"
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="endTime" className="font-bold text-slate-700">Active Until (Optional)</Label>
                <Input
                    id="endTime"
                    type="datetime-local"
                    value={endTime}
                    onChange={e => setEndTime(e.target.value)}
                    className="border-slate-200 focus:ring-primary h-11"
                />
            </div>
        </div>
        <div className="space-y-2">
            <Label htmlFor="description" className="font-bold text-slate-700">Description</Label>
            <Textarea
                id="description"
                value={quizDescription}
                onChange={e => setQuizDescription(e.target.value)}
                placeholder="What is this quiz about?"
                className="border-slate-200 focus:ring-primary min-h-[80px]"
            />
        </div>
      </div>

      {/* Rules Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Trophy className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">Scoring & Rules</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
                <Label htmlFor="timeLimit" className="font-bold text-slate-700 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Time Limit
                </Label>
                <Input
                    id="timeLimit"
                    type="number"
                    min={1}
                    value={timeLimit}
                    onChange={e => setTimeLimit(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="Mins (Empty = ∞)"
                    className="border-slate-200 focus:ring-primary h-11"
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="pointsPerQuestion" className="font-bold text-slate-700">Points / Question</Label>
                <Input
                    id="pointsPerQuestion"
                    type="number"
                    min={1}
                    value={pointsPerQuestion}
                    onChange={e => setPointsPerQuestion(Number(e.target.value))}
                    className="border-slate-200 focus:ring-primary h-11"
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="passcode" className="font-bold text-slate-700 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" /> Passcode
                </Label>
                <Input
                    id="passcode"
                    type="text"
                    value={passcode}
                    onChange={e => setPasscode(e.target.value)}
                    placeholder="Optional"
                    className="border-slate-200 focus:ring-primary h-11"
                />
            </div>
        </div>
      </div>

      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
        <div className="flex items-center space-x-3">
          <Checkbox
            id="negativeMarking"
            checked={negativeMarking}
            onCheckedChange={(checked: boolean) => setNegativeMarking(checked)}
          />
          <Label htmlFor="negativeMarking" className="font-bold text-slate-700 cursor-pointer">Enable Negative Marking</Label>
        </div>
        {negativeMarking && (
          <div className="animate-in slide-in-from-top-2 duration-200 pl-7">
            <Label htmlFor="negativePointsPerQuestion" className="text-xs font-bold text-red-500 uppercase tracking-wider mb-2 block">Deduction per Wrong Answer</Label>
            <Input
              id="negativePointsPerQuestion"
              type="number"
              min={0}
              step={0.1}
              value={negativePointsPerQuestion}
              onChange={e => setNegativePointsPerQuestion(Number(e.target.value))}
              className="border-red-200 focus:ring-red-400 h-10 max-w-[150px]"
            />
          </div>
        )}
      </div>

      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
        <div className="flex items-center space-x-3">
          <Checkbox
            id="allowRetake"
            checked={allowRetake}
            onCheckedChange={(checked: boolean) => setAllowRetake(checked)}
          />
          <Label htmlFor="allowRetake" className="font-bold text-slate-700 cursor-pointer">Allow Quiz Retakes</Label>
        </div>
        {allowRetake && (
          <div className="animate-in slide-in-from-top-2 duration-200 pl-7">
            <p className="text-xs text-slate-500">Students can retake this quiz multiple times.</p>
          </div>
        )}
      </div>

      <div className="pt-4">
        <Button 
            onClick={createQuiz} 
            disabled={loading} 
            className="w-full bg-primary hover:bg-primary/90 text-white font-bold h-12 rounded-xl shadow-lg shadow-blue-100"
        >
            {loading ? (
                <span className="flex items-center gap-2">
                    <FileQuestion className="w-4 h-4 animate-pulse" />
                    Generating Quiz...
                </span>
            ) : (
                'Create Quiz Now'
            )}
        </Button>
        {message && (
            <p className={`mt-4 text-center text-sm font-bold ${message.includes('success') ? 'text-lime-600' : 'text-red-500'}`}>
                {message}
            </p>
        )}
      </div>
    </div>
  );
}
