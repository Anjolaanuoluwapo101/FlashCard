import { cn } from '@/lib/utils';
import { Link, usePage } from '@inertiajs/react';
import { type PropsWithChildren } from 'react';

const sidebarNavItems = [
    { title: 'Profile', href: '/settings/profile' },
    { title: 'Security', href: '/settings/password' },
    { title: 'Appearance', href: '/settings/appearance' },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { url } = usePage();
    const currentPath = url.split('?')[0];

    return (
        <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:space-y-10 sm:p-8">
            <header className="space-y-1">
                <h1 className="text-2xl font-bold sm:text-3xl">Settings</h1>
                <p className="text-muted-foreground">Manage your profile, password and preferences.</p>
            </header>

            <div className="flex flex-col gap-8 lg:flex-row lg:gap-16">
                <nav aria-label="Settings" className="w-full shrink-0 lg:w-56">
                    <ul className="flex gap-1 overflow-x-auto lg:flex-col">
                        {sidebarNavItems.map((item) => {
                            const active = currentPath === item.href;
                            return (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        aria-current={active ? 'page' : undefined}
                                        className={cn(
                                            'flex min-h-11 items-center rounded px-3 font-medium whitespace-nowrap transition-colors duration-150',
                                            active ? 'margin-rule bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                                        )}
                                    >
                                        {item.title}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                <section className="max-w-2xl min-w-0 flex-1 space-y-12">{children}</section>
            </div>
        </div>
    );
}
