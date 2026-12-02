import { Appearance, useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { LucideIcon, Monitor, Moon, Sun } from 'lucide-react';
import { HTMLAttributes } from 'react';

export default function AppearanceToggleTab({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
    const { appearance, updateAppearance } = useAppearance();

    const tabs: { value: Appearance; icon: LucideIcon; label: string }[] = [
        { value: 'light', icon: Sun, label: 'Light' },
        { value: 'dark', icon: Moon, label: 'Dark' },
        { value: 'system', icon: Monitor, label: 'System' },
    ];

    return (
        <div role="radiogroup" aria-label="Colour theme" className={cn('inline-flex gap-1 rounded border bg-muted p-1', className)} {...props}>
            {tabs.map(({ value, icon: Icon, label }) => (
                <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={appearance === value}
                    onClick={() => updateAppearance(value)}
                    className={cn(
                        'flex min-h-9 items-center gap-2 rounded px-3 font-medium transition-colors duration-150',
                        appearance === value ? 'bg-background text-foreground ring-1 ring-primary' : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    <Icon className="size-4" aria-hidden="true" />
                    {label}
                </button>
            ))}
        </div>
    );
}
