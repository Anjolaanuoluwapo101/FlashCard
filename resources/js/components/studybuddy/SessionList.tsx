import { useEffect, useState } from 'react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, ArrowRight } from 'lucide-react';

const SKELETON_ROW_COUNT = 3;

interface Session {
    id: number;
    quiz_id: number;
    current_mode: string;
    current_chunk_index: number;
    updated_at: string;
    quiz?: {
        id: number;
        title: string;
    };
}

interface SessionListProps {
    onResumeSession: (quizId: number, mode: string) => void;
    refreshKey: number;
}

const formatLastActive = (iso: string): string => {
    const date = new Date(iso);
    const day = date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${day}, ${time}`;
};

export default function SessionList({ onResumeSession, refreshKey }: SessionListProps) {
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchSessions();
    }, [refreshKey]);

    const fetchSessions = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await axios.get('/study-buddy/sessions');
            setSessions(response.data.sessions);
        } catch (error) {
            console.error('Failed to fetch sessions', error);
            setError('Could not load your past sessions.');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="divide-y border-y" aria-busy="true" aria-label="Loading sessions">
                {Array.from({ length: SKELETON_ROW_COUNT }, (_, i) => (
                    <div key={i} className="flex items-center justify-between gap-4 py-4">
                        <div className="space-y-2">
                            <Skeleton className="h-5 w-48" />
                            <Skeleton className="h-4 w-32" />
                        </div>
                        <Skeleton className="h-9 w-24" />
                    </div>
                ))}
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col gap-3 rounded border border-destructive/50 bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4" role="alert">
                <p className="flex items-center gap-2">
                    <AlertCircle className="size-5 shrink-0 text-destructive" aria-hidden="true" />
                    {error}
                </p>
                <Button type="button" variant="outline" size="sm" onClick={fetchSessions}>
                    Try again
                </Button>
            </div>
        );
    }

    if (sessions.length === 0) {
        return (
            <div className="space-y-1 rounded border border-dashed p-8">
                <p className="font-semibold">No sessions yet</p>
                <p className="text-muted-foreground">Start one from the "New session" tab and it will show up here.</p>
            </div>
        );
    }

    return (
        <ul className="divide-y border-y">
            {sessions.map((session) => (
                <li key={session.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="min-w-0 space-y-1">
                        <p className="truncate font-semibold">{session.quiz?.title || 'Untitled session'}</p>
                        <p className="text-sm text-muted-foreground tabular-nums">
                            <span className="capitalize">{session.current_mode}</span>
                            {' · '}Section {session.current_chunk_index + 1}
                            {' · '}Last active {formatLastActive(session.updated_at)}
                        </p>
                    </div>
                    <Button
                        variant="outline"
                        className="min-h-11 w-full sm:w-auto"
                        onClick={() => onResumeSession(session.quiz_id, session.current_mode)}
                    >
                        Resume <ArrowRight aria-hidden="true" />
                    </Button>
                </li>
            ))}
        </ul>
    );
}
