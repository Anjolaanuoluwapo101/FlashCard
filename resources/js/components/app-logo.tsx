export default function AppLogo() {
    return (
        <>
            <div
                className="flex aspect-square size-8 items-center justify-center rounded bg-sidebar-primary font-display text-lg font-bold text-sidebar-primary-foreground"
                aria-hidden="true"
            >
                F
            </div>
            <div className="ml-1 grid flex-1 text-left">
                <span className="truncate font-display text-lg leading-none font-bold">FlashCard</span>
            </div>
        </>
    );
}
