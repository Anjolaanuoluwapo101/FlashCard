# DESIGN.md - FlashCard

## Context (from discovery)

- Artifact type: SaaS application (composite: auth flow, dashboard, document/module manager, quiz-taking, PDF reader, mastery charts, settings). The welcome page is a separate marketing region and is out of scope for this pass.
- Positioning: consumer-leaning education tool, playful-but-orderly.
- Audience: university students preparing for exams. Primary action: answer the next question (quiz or Study Buddy), then see mastery move.
- Adjectives: warm, encouraging, earnest, focused, tactile.
- Visual word translations:
  - warm -> warm paper neutrals, a marker-red accent, humanist grotesque body
  - encouraging -> progress and correct answers get a clear, quick, small confirmation; wrong answers are marked like a teacher's pen, not an alarm
  - earnest -> no gradients, no glass, no decoration without a job; hairline rules and one accent
  - focused -> low chroma surfaces, one accent used only on primary action, active state and focus
  - tactile -> 4px corners, 1px rule-blue edges, pressed-state translate, ink-dark text
- Aesthetic essence (3 words): ruled, earnest, handmarked
- Single-minded proposition: studying here feels like working in a well-kept notebook that a good teacher has marked up.
- References: admire a ruled school notebook (rule-blue hairlines, red margin line) and teacher's red-pen marking; Notion for calm surfaces and Linear for consistent components. Avoid the default shadcn blue-on-grey look and gamified streak-flame apps.
- Mode: both (light designed first, dark designed separately) | Density: balanced, denser in tables and the quiz list, airy in the reader and quiz-taking.
- Constraints: Laravel + Inertia + React 19, Tailwind v4, shadcn/ui semantic tokens (components already read `--background`, `--primary`, etc.), fonts from Bunny Fonts (no Google requests), WCAG 2.2 AA.

## Aesthetic

- Direction: "Margin". A ruled-notebook system.
- Defining trait: structure comes from rules, not boxes. Hairline rule-blue lines separate sections, table rows and list items; surfaces stay flat (edge, never shadow).
- Signature move: the red margin rule. A 2px vertical marker-red line marks the single "you are here" item: active sidebar item, current question, focused field. It appears once per view region, never as decoration.
- Category default refused: grey sidebar + white rounded-xl cards with soft shadows and a blue primary.

## Typography

- Display: Bricolage Grotesque | source: Bunny Fonts (Google mirror) | license: OFL
- Body: Hanken Grotesk | source: Bunny Fonts | license: OFL
- Mono (code, IDs only): system `ui-monospace` stack
- Scale: ratio 1.2 (Minor Third), base 16px

| step | size | line-height | use |
|------|------|-------------|-----|
| display | 2.49rem (40px) | 1.1 | page hero, empty states |
| h1 | 2.07rem (33px) | 1.15 | page title |
| h2 | 1.73rem (28px) | 1.2 | section |
| h3 | 1.44rem (23px) | 1.25 | card/panel title |
| body | 1rem (16px) | 1.6 | text, quiz questions |
| small | 0.833rem (13.3px) | 1.5 | meta, captions |

- Weights: display 600/700, body 400/500/600 | Measure: 65ch for question and reader text | Tracking: display -0.01em, uppercase labels +0.06em
- Numerals: `tabular-nums` on every table, score, timer and percentage.
- Utilities keep Tailwind's default `text-*` steps; the scale above is the target for headings (h1-h3 use `--font-display`).

## Color

- Strategy: marker red against warm paper and rule-blue hairlines. Reads as notebook plus red pen, which is far from the indigo/blue default. The accent is the pen: used only for primary action, the margin rule, focus and the active tab.
- Distribution: 60 paper neutrals / 30 ink and rule-blue / 10 marker red.
- Tension to manage: destructive is also a red. Destructive uses deeper crimson (hue 20, lower lightness), is never a filled button next to the primary, and always carries a text label plus a confirm step. Meaning is never carried by color alone.
- Palette (role -> OKLCH | approx hex), light:
  - bg: oklch(0.975 0.005 95) | #f8f7f4
  - surface (card, popover): oklch(0.995 0.003 95) | #fdfdfb
  - fg (ink): oklch(0.24 0.02 250) | #272d35
  - muted (fill): oklch(0.95 0.008 95) | #f1f0ec
  - muted-fg: oklch(0.50 0.02 250) | #5a6169
  - border (rule-blue): oklch(0.88 0.03 235) | #c9dae6
  - input border: oklch(0.62 0.03 235) | #7f93a1 (3:1 against surface)
  - accent / primary (marker red): oklch(0.57 0.19 32) | #c8452a, white text (5.5:1)
  - hover fill (shadcn "accent"): oklch(0.945 0.012 235) | #e9eef3, ink text
  - success: oklch(0.52 0.12 155) | #2b7a50
  - warning: oklch(0.78 0.14 85) | #e0a92e, ink text
  - error / destructive: oklch(0.50 0.19 20) | #a8283a
- Dark mode overrides (designed, not inverted):
  - bg: oklch(0.18 0.012 250) | #14181d
  - surface: oklch(0.22 0.014 250) | #1b2026; popover oklch(0.25 0.014 250)
  - fg: oklch(0.94 0.008 95) | #ecebe7 (off-white, warm)
  - muted-fg: oklch(0.72 0.015 250)
  - border: oklch(0.32 0.02 250); input: oklch(0.50 0.02 250)
  - primary: oklch(0.70 0.15 32) (lighter, desaturated marker red) with ink text oklch(0.18 0.012 250)
  - destructive: oklch(0.62 0.19 20)
- Charts (5 distinct, none violet): marker red, teal oklch(0.58 0.10 195), ochre oklch(0.76 0.14 85), pen blue oklch(0.62 0.12 240), grass oklch(0.60 0.13 150).

## Spacing, radius, shadow

- Spacing base: 4px (Tailwind default). Rhythm: 2-3 units inside a group, 6-8 units between sections.
- Radius: 4px for every component (`--radius`), `rounded-full` for pills, avatars and status chips. `rounded-xl`/`2xl` are remapped to 4px so existing components inherit it.
- Shadow approach: defined edge only (1px rule-blue border). All `shadow-*` utilities are neutralised. Floating layers (popover, dropdown, dialog) separate with a border, plus the scrim for dialogs.

## Layout and composition

- Grid: 12-column in content area, 24px gutters, 24-32px page margins; sidebar 16rem.
- Spacing rhythm: tight within a group, generous between sections; section headings sit on a rule-blue line.
- Signature layout move: lists and tables are ruled, not carded. Quiz list, file list and attempt history are rows separated by hairlines; cards are reserved for objects with their own actions (a module, a quiz).
- Density: balanced | Scanning: F-pattern on dashboard (current in-progress attempt top-left), Z on auth.
- Responsive: mobile-first, breakpoints Tailwind defaults; quiz-taking is single column at every width.

## Components and states

- Button hierarchy (ranked by importance, not meaning): primary filled marker red / secondary rule-blue outline / tertiary ink text link. One primary per view region. States: hover (-6% lightness), active (translateY 1px), focus-visible (3px ring, ring colour = primary), disabled (50% opacity, no pointer), loading (spinner replaces icon, label stays).
- Inputs: visible label above the field, never placeholder-as-label; 3:1 input border; focus draws the margin rule on the left edge plus the ring; errors appear inline on blur and keep the typed value.
- Tables: left-align text, right-align `tabular-nums` figures, 1px rule-blue row separators, no zebra, no vertical lines.
- Overlays: dialogs for confirmations and forms, popovers scale from their trigger, focus trapped and returned.
- Empty / loading / error: empty states say what goes here and offer the one next action; loading uses skeleton blocks the size of the final content; errors say what failed and offer retry, in plain words.
- Correct / incorrect marking: correct = success tick mark plus the word "Correct"; incorrect = crimson cross plus the word "Incorrect" and the right answer; never color alone.
- Focus ring: 3px, `--ring` at 50% alpha, 2px offset from the control edge.

## Motion

- Duration scale: instant 100ms, fast 150ms, normal 200ms, slow 300ms, sheet 500ms.
- Easing: `--ease-out` cubic-bezier(0.23, 1, 0.32, 1) default; `--ease-in-out` cubic-bezier(0.77, 0, 0.175, 1); `--ease-exit` cubic-bezier(0.4, 0, 1, 1).
- What animates: transform and opacity only. No bounce or elastic. High-frequency actions (typing, option select in a quiz) do not animate beyond a 100ms state change.
- Signature motion: the margin rule draws itself (scaleY 0 to 1, 150ms, origin top) when an item becomes active.
- Reduced motion: transitions and animations collapse to near-instant; the margin rule just appears.

## Iconography

- Set: lucide-react (already in repo), customised by constraint | grid 24px | stroke 1.75px | round caps and joins | corner radius matches the 4px component radius. Always paired with a text label for actions that change data.

## Imagery and illustration

- Mode: real product views (the user's own documents, charts) over stock. No people-with-laptops, no gradient blobs, no corporate-Memphis figures.
- Illustration (empty states only, if added): single-weight ink line drawings with one marker-red mark, in the same 1.75px stroke as the icons.
- Text-over-image contrast: any text on an image sits on a solid surface block, never directly on the image.

## Dark mode

- Base bg: oklch(0.18 0.012 250) near-black, hue-tinted | fg: warm off-white oklch(0.94 0.008 95)
- Elevation ramp: bg 0.18 -> surface 0.22 -> popover 0.25 (lightness steps, not shadows)
- Accent (dark): oklch(0.70 0.15 32), a lighter and less saturated marker red | border: lighter than surface (0.32)
- Theme is driven by the `.dark` class (HandleAppearance middleware); semantic tokens only.

## Accessibility

- Contrast: text AA in both modes (body ink on paper ~14:1, muted-fg ~6:1, white on primary ~5.5:1). Non-text UI (input borders) 3:1.
- Focus: visible 3px ring on every interactive control. Keyboard: all flows operable; quiz options are a radio group.
- Targets: 24px minimum, 40px for primary controls on touch. Color independence: required (see correct/incorrect marking). Reduced motion: honoured globally.
- Known gap: dark-mode `text-destructive` on bg is ~4.4:1 (passes AA for normal text only just); use the icon plus label pair rather than relying on the tint.

## Tokens (source of truth)

```css
:root {
  --font-display: 'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif;
  --font-sans: 'Hanken Grotesk', ui-sans-serif, system-ui, sans-serif;
  --radius: 0.25rem;
  --background: oklch(0.975 0.005 95);
  --foreground: oklch(0.24 0.02 250);
  --card: oklch(0.995 0.003 95);
  --primary: oklch(0.57 0.19 32);
  --primary-foreground: oklch(0.99 0 0);
  --muted-foreground: oklch(0.5 0.02 250);
  --border: oklch(0.88 0.03 235);
  --input: oklch(0.62 0.03 235);
  --ring: oklch(0.57 0.19 32);
  --success: oklch(0.52 0.12 155);
  --warning: oklch(0.78 0.14 85);
  --destructive: oklch(0.5 0.19 20);
  --duration-instant: 100ms; --duration-fast: 150ms; --duration-normal: 200ms;
  --duration-slow: 300ms; --duration-sheet: 500ms;
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
}
/* full light + .dark sets live in resources/css/app.css; DESIGN.md wins on drift */
```

- Adapter: Tailwind v4 `@theme` + shadcn semantic tokens (`resources/css/app.css`). Components keep reading semantic variables; no component file changes are required for the token pass.

## Cards and surfaces

- Cards/surfaces: 1px rule-blue border, no shadow, 4px radius, `surface` fill. Nesting: avoid cards in cards; use a rule and spacing instead.

## Slop audit

- Date: 2026-12-01 | Result: pass on tokens and source-level page audit (no slate/blue/lime, shadows, `text-[10px]` or `animate-in` in restyled files). Rendered check in light and dark still pending.
- Notes: no indigo/violet, no gradients, no glass, one shadow approach (edge), radius capped at 4px plus pill, Inter/Roboto/Arial not used. Bare-structure check: the skeleton deviates from the category default only once pages adopt ruled lists and the margin rule; until then the token pass changes surface, not structure. That is the next step.

## Changelog

- 2026-12-01: initial system committed (Margin). Scope of first pass: DESIGN.md plus tokens in `app.css` and font links in `app.blade.php`. Pages and components untouched.
- 2026-12-01: pages restyled to Margin: shell, dashboard, QuizAttempt, StudyBuddy, Mastery, Documents (upload, Quiz Studio, quiz list/creation, Read Buddy), Auth, Settings. Pages use ruled lists and `margin-rule` instead of cards; one primary button per region; status carries text, not colour alone. `app.blade.php` html background aligned with `--background`. `welcome.tsx` is the unrouted Laravel starter and was left as is.
