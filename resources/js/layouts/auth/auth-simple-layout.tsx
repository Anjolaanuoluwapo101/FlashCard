import { Link } from '@inertiajs/react';
import { type PropsWithChildren } from 'react';

interface AuthLayoutProps {
    name?: string;
    title?: string;
    description?: string;
}

export default function AuthSimpleLayout({ children, title, description }: PropsWithChildren<AuthLayoutProps>) {
    return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-8 md:p-10">
            <div className="w-full max-w-md space-y-8">
                <Link href="/" className="inline-flex items-center gap-2 rounded focus-visible:ring-2 focus-visible:ring-ring">
                    <span
                        className="flex size-8 items-center justify-center rounded bg-primary font-display text-lg font-bold text-primary-foreground"
                        aria-hidden="true"
                    >
                        F
                    </span>
                    <span className="font-display text-lg font-bold">FlashCard</span>
                </Link>

                <main className="space-y-6">
                    <header className="margin-rule space-y-2 py-1 pl-4">
                        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
                        {description && <p className="text-muted-foreground">{description}</p>}
                    </header>
                    {children}
                </main>

                <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} FlashCard</p>
            </div>
        </div>
    );
}
