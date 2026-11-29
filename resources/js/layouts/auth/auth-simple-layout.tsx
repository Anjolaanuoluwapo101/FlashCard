import AppLogoIcon from '@/components/app-logo-icon';
import { Link } from '@inertiajs/react';
import { type PropsWithChildren } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

interface AuthLayoutProps {
    name?: string;
    title?: string;
    description?: string;
}

export default function AuthSimpleLayout({ children, title, description }: PropsWithChildren<AuthLayoutProps>) {
    return (
        <div className="bg-slate-50 flex min-h-screen flex-col items-center justify-center p-6 md:p-10 animate-in fade-in duration-700">
            <div className="w-full max-w-md space-y-8">
                <div className="flex flex-col items-center gap-6">
                    <Link href="/" className="flex flex-col items-center gap-3 group">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary shadow-xl shadow-blue-100 group-hover:scale-110 transition-transform duration-300">
                            <AppLogoIcon className="size-8 fill-current text-white" />
                        </div>
                        <span className="text-2xl font-black text-slate-800 tracking-tighter uppercase italic">FlashCard</span>
                    </Link>

                    <Card className="w-full border-slate-200 shadow-2xl shadow-slate-200/60 rounded-[2.5rem] overflow-hidden bg-white ring-1 ring-slate-100">
                        <CardHeader className="pt-10 pb-2 px-10 text-center space-y-2">
                            <h1 className="text-2xl font-black text-slate-800 tracking-tight">{title}</h1>
                            <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] leading-relaxed px-4">{description}</p>
                        </CardHeader>
                        <CardContent className="p-10 pt-6">
                            {children}
                        </CardContent>
                    </Card>
                    
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        © {new Date().getFullYear()} FlashCard AI Learning
                    </p>
                </div>
            </div>
        </div>
    );
}
