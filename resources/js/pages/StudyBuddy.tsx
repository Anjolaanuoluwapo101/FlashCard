import { useState } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import SessionCreator from '@/components/studybuddy/SessionCreator';
import SessionList from '@/components/studybuddy/SessionList';
import ActiveSession from '@/components/studybuddy/ActiveSession';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GraduationCap, BookOpen, History, Sparkles } from 'lucide-react';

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

            <div className="max-w-5xl mx-auto px-8 py-10">
                {!activeQuizId ? (
                    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
                        <div className="flex items-center gap-5 mb-2">
                            <div className="p-4 bg-primary rounded-2xl shadow-xl shadow-blue-100 flex items-center justify-center">
                                <GraduationCap className="w-10 h-10 text-white" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                                    Study Buddy
                                    <Sparkles className="w-5 h-5 text-amber-400 fill-amber-400" />
                                </h1>
                                <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Master your materials through AI-powered testing</p>
                            </div>
                        </div>

                        <Tabs defaultValue="create" className="w-full">
                            <TabsList className="grid w-full grid-cols-2 mb-10 h-14 p-1.5 bg-slate-100/80 backdrop-blur-sm rounded-2xl border border-slate-200 shadow-inner">
                                <TabsTrigger value="create" className="rounded-xl font-black text-xs uppercase tracking-wider data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-md transition-all">
                                    <BookOpen className="w-4 h-4 mr-2" />
                                    New Session
                                </TabsTrigger>
                                <TabsTrigger value="resume" className="rounded-xl font-black text-xs uppercase tracking-wider data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-md transition-all">
                                    <History className="w-4 h-4 mr-2" />
                                    Recent Sessions
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="create" className="mt-0 focus-visible:outline-none outline-none">
                                <div className="bg-white rounded-[2.5rem] border border-slate-200 p-10 shadow-2xl shadow-slate-200/40">
                                    <SessionCreator onSessionCreated={handleSessionCreated} />
                                </div>
                            </TabsContent>

                            <TabsContent value="resume" className="mt-0 focus-visible:outline-none outline-none">
                                <div className="bg-white rounded-[2.5rem] border border-slate-200 p-10 shadow-2xl shadow-slate-200/40">
                                    <SessionList 
                                        onResumeSession={handleResumeSession} 
                                        refreshKey={refreshSessionsKey} 
                                    />
                                </div>
                            </TabsContent>
                        </Tabs>
                    </div>
                ) : (
                    <div className="animate-in zoom-in-95 duration-500">
                        <ActiveSession 
                            quizId={activeQuizId} 
                            initialMode={initialMode}
                            onExit={handleExitSession} 
                        />
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
