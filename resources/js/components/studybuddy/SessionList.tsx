import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PlayCircle, Clock, CheckCircle2 } from 'lucide-react';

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
        return <div className="flex justify-center p-8 text-gray-500 italic">Loading past sessions...</div>;
    }

    if (error) {
        return (
            <Card className="border-red-200 bg-red-50">
                <CardContent className="flex items-center justify-between p-4 text-red-700">
                    <p>{error}</p>
                    <button type="button" onClick={fetchSessions} className="text-sm font-semibold underline">
                        Retry
                    </button>
                </CardContent>
            </Card>
        );
    }

    if (sessions.length === 0) {
        return (
            <Card className="bg-gray-50 border-dashed">
                <CardContent className="flex flex-col items-center justify-center p-8 text-gray-500">
                    <Clock className="w-10 h-10 mb-2 opacity-20" />
                    <p>No previous sessions found.</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center">
                <Clock className="w-5 h-5 mr-2 text-blue-600" />
                Resume Previous Sessions
            </h3>
            <div className="grid grid-cols-1 gap-4">
                {sessions.map((session) => (
                    <Card key={session.id} className="hover:border-blue-300 transition-colors">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-md flex justify-between items-start">
                                <span>{session.quiz?.title || 'Untitled Session'}</span>
                                <span className="text-xs font-normal bg-blue-100 text-blue-700 px-2 py-1 rounded-full uppercase">
                                    {session.current_mode}
                                </span>
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Last active: {new Date(session.updated_at).toLocaleDateString()} at {new Date(session.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex justify-between items-center pt-0">
                            <div className="text-xs text-gray-500 flex items-center">
                                <CheckCircle2 className="w-3 h-3 mr-1 text-green-500" />
                                Progress: Chunk {session.current_chunk_index + 1}
                            </div>
                            <Button 
                                size="sm" 
                                variant="outline" 
                                className="h-8 text-xs flex items-center gap-1 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200"
                                onClick={() => onResumeSession(session.quiz_id, session.current_mode)}
                            >
                                <PlayCircle className="w-3 h-3" />
                                Resume
                            </Button>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
