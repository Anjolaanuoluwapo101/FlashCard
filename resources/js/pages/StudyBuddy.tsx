import { useState } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import SessionCreator from '@/components/studybuddy/SessionCreator';
import SessionList from '@/components/studybuddy/SessionList';
import ActiveSession from '@/components/studybuddy/ActiveSession';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function StudyBuddyPage() {
    const [activeQuizId, setActiveQuizId] = useState<number | null>(null);
    const [initialMode, setInitialMode] = useState('objective');
    const [refreshSessionsKey, setRefreshSessionsKey] = useState(0);

    const handleSessionCreated = (quizId: number) => {
        setActiveQuizId(quizId);
        setInitialMode('objective');
    };

    const handleResumeSession = (quizId: number, mode: string) => {
        setActiveQuizId(quizId);
        setInitialMode(mode);
    };

    const handleExitSession = () => {
        setActiveQuizId(null);
        setRefreshSessionsKey(prev => prev + 1);
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Study Buddy', href: '/study-buddy' }]}>
            <Head title="Study Buddy" />

            <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-8">
                {!activeQuizId ? (
                    <div className="space-y-8">
                        <header className="space-y-1">
                            <h1 className="text-2xl font-bold sm:text-3xl">Study Buddy</h1>
                            <p className="max-w-prose text-muted-foreground">
                                Choose your documents and get quizzed on them, one section at a time.
                            </p>
                        </header>

                        <Tabs defaultValue="create" className="w-full">
                            <TabsList className="mb-6 h-11 w-full sm:w-auto">
                                <TabsTrigger value="create" className="h-full flex-1 sm:flex-none">New session</TabsTrigger>
                                <TabsTrigger value="resume" className="h-full flex-1 sm:flex-none">Recent sessions</TabsTrigger>
                            </TabsList>

                            <TabsContent value="create" className="mt-0">
                                <SessionCreator onSessionCreated={handleSessionCreated} />
                            </TabsContent>

                            <TabsContent value="resume" className="mt-0">
                                <SessionList
                                    onResumeSession={handleResumeSession}
                                    refreshKey={refreshSessionsKey}
                                />
                            </TabsContent>
                        </Tabs>
                    </div>
                ) : (
                    <ActiveSession
                        quizId={activeQuizId}
                        initialMode={initialMode}
                        onExit={handleExitSession}
                    />
                )}
            </div>
        </AppLayout>
    );
}
