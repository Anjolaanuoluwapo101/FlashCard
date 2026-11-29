import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { type NavItem } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { type PropsWithChildren } from 'react';

const sidebarNavItems = [
    {
        title: 'Profile',
        href: '/settings/profile',
        icon: null,
    },
    {
        title: 'Security',
        href: '/settings/password',
        icon: null,
    },
    {
        title: 'Appearance',
        href: '/settings/appearance',
        icon: null,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { url } = usePage();
    const currentPath = url;

    return (
        <div className="px-8 py-10">
            <header className="mb-10">
                <h1 className="text-3xl font-black text-slate-800 tracking-tight">Account Settings</h1>
                <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px] mt-1">Manage your profile, password and preferences</p>
            </header>

            <div className="flex flex-col space-y-8 lg:flex-row lg:space-y-0 lg:space-x-16">
                <aside className="w-full lg:w-56 flex-shrink-0">
                    <nav className="flex flex-col gap-2">
                        {sidebarNavItems.map((item, index) => (
                            <Link 
                                key={`${item.href}-${index}`}
                                href={item.href} 
                                
                                className={cn(
                                    "flex items-center px-4 py-3 text-xs font-black uppercase tracking-wider rounded-xl transition-all border-l-4",
                                    currentPath === item.href 
                                        ? "bg-blue-50 text-primary border-primary shadow-sm" 
                                        : "text-slate-400 border-transparent hover:bg-slate-50 hover:text-slate-600"
                                )}
                            >
                                {item.title}
                            </Link>
                        ))}
                    </nav>
                </aside>

                <Separator className="my-6 md:hidden" />

                <div className="flex-1 max-w-2xl animate-in fade-in slide-in-from-right-4 duration-500">
                    <section className="space-y-12">{children}</section>
                </div>
            </div>
        </div>
    );
}
