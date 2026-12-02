export default function HeadingSmall({ title, description }: { title: string; description?: string }) {
    return (
        <header className="space-y-1 border-b pb-3">
            <h2 className="text-lg font-semibold">{title}</h2>
            {description && <p className="text-muted-foreground">{description}</p>}
        </header>
    );
}
