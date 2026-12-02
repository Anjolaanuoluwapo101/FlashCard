import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { useState } from 'react';

interface SampleCard {
    source: string;
    question: string;
    answer: string;
}

// Real-looking content beats lorem ipsum: it shows what a generated card actually reads like.
const SAMPLE_CARDS: SampleCard[] = [
    {
        source: 'Cell respiration, page 3',
        question: 'Where in the cell does the Krebs cycle take place?',
        answer: 'In the mitochondrial matrix. It produces the NADH and FADH2 that feed the electron transport chain.',
    },
    {
        source: 'Cell respiration, page 5',
        question: 'Why does a cell with no oxygen switch to fermentation?',
        answer: 'Fermentation regenerates NAD+, which glycolysis needs to keep making a small amount of ATP.',
    },
    {
        source: 'Cell respiration, page 6',
        question: 'Roughly how much ATP does one glucose molecule yield with oxygen?',
        answer: 'About 30 to 32 ATP, compared with 2 ATP from glycolysis alone.',
    },
];

const STEPS = [
    { title: 'Upload your notes', body: 'PDF, PowerPoint or Word. We read the text and keep your original for studying later.' },
    { title: 'Get a quiz built from them', body: 'Objective and theory questions come from your own material, not a generic question bank.' },
    { title: 'Study until it sticks', body: 'Study Buddy walks you through the questions and brings back the ones you got wrong.' },
    { title: 'See what you have mastered', body: 'Every question moves between struggling and mastered, so you know what to revise next.' },
];

const TOOLS = [
    { name: 'Read Buddy', body: 'Read your document next to your notes. Highlight, draw and write on the page, then ask an AI model about a passage.' },
    { name: 'Quizzes', body: 'Pick the chapters you want and generate a timed quiz. Theory answers are graded with feedback on what you missed.' },
    { name: 'Study Buddy', body: 'A guided session through your questions, with weak ones first. No timer, no pressure, just practice.' },
    { name: 'Mastery', body: 'A running picture of every module, from questions you struggle with to ones you have mastered.' },
];

function FlipCard() {
    const [index, setIndex] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const card = SAMPLE_CARDS[index];

    const next = () => {
        setFlipped(false);
        // Wait for the card to turn back so the next question is never visible mid-flip.
        window.setTimeout(() => setIndex((i) => (i + 1) % SAMPLE_CARDS.length), 250);
    };

    return (
        <div className="w-full max-w-md">
            <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                aria-label={flipped ? 'Show the question' : 'Show the answer'}
                className="group block w-full rounded-lg text-left [perspective:1200px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
            >
                <span
                    className={`relative block min-h-72 w-full transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none sm:min-h-80 ${
                        flipped ? '[transform:rotateY(180deg)]' : ''
                    }`}
                >
                    <span className="absolute inset-0 flex flex-col justify-between rounded-lg border border-border bg-card p-6 shadow-lg [backface-visibility:hidden] sm:p-8">
                        <span className="text-sm text-muted-foreground">{card.source}</span>
                        <span className="font-display text-2xl leading-snug font-semibold text-card-foreground sm:text-3xl">{card.question}</span>
                        <span className="text-sm font-medium text-primary">Tap to see the answer</span>
                    </span>
                    <span className="absolute inset-0 flex flex-col justify-between rounded-lg bg-primary p-6 text-primary-foreground shadow-lg [backface-visibility:hidden] [transform:rotateY(180deg)] sm:p-8">
                        <span className="text-sm opacity-80">Answer</span>
                        <span className="text-lg leading-relaxed sm:text-xl">{card.answer}</span>
                        <span className="text-sm font-medium opacity-90">Tap to flip back</span>
                    </span>
                </span>
            </button>
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
                <span aria-live="polite">
                    Card {index + 1} of {SAMPLE_CARDS.length}
                </span>
                <button
                    type="button"
                    onClick={next}
                    className="min-h-11 rounded-md px-3 font-medium text-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    Next card
                </button>
            </div>
        </div>
    );
}

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;
    const primaryHref = auth.user ? route('dashboard') : route('register');
    const primaryLabel = auth.user ? 'Open your dashboard' : 'Create a free account';

    return (
        <>
            <Head title="Turn your notes into quizzes" />
            <div className="min-h-screen bg-background text-foreground">
                <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
                    <Link href="/" className="font-display text-xl font-bold tracking-tight">
                        FlashCard
                    </Link>
                    <nav className="flex items-center gap-1 text-sm sm:gap-2">
                        {auth.user ? (
                            <Link href={route('dashboard')} className="inline-flex min-h-11 items-center rounded-md border border-border px-4 font-medium hover:bg-secondary">
                                Dashboard
                            </Link>
                        ) : (
                            <>
                                <Link href={route('login')} className="inline-flex min-h-11 items-center rounded-md px-3 font-medium hover:bg-secondary sm:px-4">
                                    Log in
                                </Link>
                                <Link
                                    href={route('register')}
                                    className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 font-medium text-primary-foreground hover:bg-primary/90"
                                >
                                    Sign up
                                </Link>
                            </>
                        )}
                    </nav>
                </header>

                <main>
                    <section className="mx-auto grid w-full max-w-6xl gap-12 px-4 pt-10 pb-16 sm:px-6 sm:pt-16 sm:pb-24 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16">
                        <div>
                            <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-6xl">
                                Your notes, turned into the questions you will actually get asked.
                            </h1>
                            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
                                Upload a PDF, PowerPoint or Word file. FlashCard writes a quiz from it, helps you practise the parts you keep missing, and shows what
                                you have mastered.
                            </p>
                            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                                <Link
                                    href={primaryHref}
                                    className="inline-flex min-h-12 items-center justify-center rounded-md bg-primary px-6 font-medium text-primary-foreground hover:bg-primary/90"
                                >
                                    {primaryLabel}
                                </Link>
                                {!auth.user && (
                                    <Link
                                        href={route('login')}
                                        className="inline-flex min-h-12 items-center justify-center rounded-md border border-border px-6 font-medium hover:bg-secondary"
                                    >
                                        I already have an account
                                    </Link>
                                )}
                            </div>
                        </div>
                        <div className="flex justify-center lg:justify-end">
                            <FlipCard />
                        </div>
                    </section>

                    <section className="border-y border-border bg-secondary/60">
                        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
                            <h2 className="max-w-2xl font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
                                From a pile of slides to a study plan in four steps
                            </h2>
                            <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
                                {STEPS.map((step, i) => (
                                    <li key={step.title} className="relative border-l-2 border-primary pl-5">
                                        <span className="font-display text-sm font-semibold text-primary">Step {i + 1}</span>
                                        <h3 className="mt-1 font-display text-xl font-semibold">{step.title}</h3>
                                        <p className="mt-2 leading-relaxed text-muted-foreground">{step.body}</p>
                                    </li>
                                ))}
                            </ol>
                        </div>
                    </section>

                    <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
                        <h2 className="max-w-2xl font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">Four tools, one set of notes</h2>
                        <dl className="mt-10 divide-y divide-border border-y border-border">
                            {TOOLS.map((tool) => (
                                <div key={tool.name} className="grid gap-2 py-6 sm:grid-cols-[14rem_1fr] sm:gap-8 sm:py-8">
                                    <dt className="font-display text-2xl font-semibold">{tool.name}</dt>
                                    <dd className="max-w-2xl leading-relaxed text-muted-foreground">{tool.body}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>

                    <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
                        <div className="rounded-lg bg-foreground px-6 py-12 text-background sm:px-12 sm:py-16">
                            <h2 className="max-w-2xl font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
                                Start with the notes you already have.
                            </h2>
                            <p className="mt-4 max-w-xl text-lg opacity-80">Upload one file and have your first quiz in a few minutes.</p>
                            <Link
                                href={primaryHref}
                                className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-md bg-primary px-6 font-medium text-primary-foreground hover:bg-primary/90 sm:w-auto"
                            >
                                {primaryLabel}
                            </Link>
                        </div>
                    </section>
                </main>

                <footer className="border-t border-border">
                    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
                        <span className="font-display font-semibold text-foreground">FlashCard</span>
                        <span>Study from your own material.</span>
                    </div>
                </footer>
            </div>
        </>
    );
}
