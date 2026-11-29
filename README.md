# FlashCard

An AI-powered study tool that turns your documents into quizzes and guided study sessions. Upload a PDF, Word or PowerPoint file, and FlashCard splits it into chunks and generates objective (multiple-choice) and theory (open-ended) questions from each one.

Built with Laravel 12, Inertia.js and React 19.

## Features

- **Document upload:** accepts `.pdf`, `.docx` and `.pptx`. Office files are converted to PDF through an external conversion service, and text is then extracted and stored. Uploads are de-duplicated by content hash. Limited to `MAX_FILES_PER_UPLOAD` files of `MAX_FILE_SIZE_MB` MB each (defaults 2 / 5).
- **Modules:** group uploaded documents into subjects so related material stays together. A single quiz can pull chunks from several modules.
- **Chunked question generation:** extracted text is read in chunks (2,800 characters by default). Each chunk gets objective and/or theory questions from an LLM, and the results are cached so a chunk is never generated twice.
- **Quizzes:** build a quiz from selected chunks across modules. Choose the question format (`objective`, `theory` or `mixed`), set a title, description, time limit, start/end window, scoring rules (points, negative marking) and an optional passcode. Retakes are opt-in per quiz (`allow_retake`). Attempts are submitted, graded and recorded.
- **Study Buddy:** a session-based study mode that steps through a quiz chunk by chunk. Wrong answers from a quiz attempt can be drilled here directly, and questions are ordered worst-first (missed, then complexity 1). Answering updates a per-question mastery level.
- **Read Buddy:** an in-browser PDF reader with per-page notes and drawings, served through time-limited signed URLs, with a breadcrumb back to the owning module.
- **Mastery progress:** a trend chart of questions mastered over time plus a weak-area heatmap per section, so students can see what to study next.
- **AI model settings:** per-user provider selection (Groq, Gemini, DeepSeek, Meta AI, OpenAI) with their own API key, and a fallback chain when a provider is unavailable.
- **Accounts:** registration, login, email verification, password reset and profile/appearance settings (Laravel starter kit, Sanctum).

## Tech stack

| Layer | Tools |
|---|---|
| Backend | PHP 8.2+, Laravel 12, Sanctum, Jetstream, Inertia (Laravel adapter), Ziggy |
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 4, Radix UI, Headless UI, lucide-react |
| Documents | `smalot/pdfparser`, `phpoffice/phppresentation`, `mammoth`, `@react-pdf-viewer/*`, `@react-pdf/renderer` |
| AI | `adaiasmagdiel/meta-ai-api` (Meta AI client), Google Gemini SDKs, OpenAI-compatible `ChatGPT` service |
| Data | SQLite by default; database-backed queue, cache and sessions |
| Testing and quality | Pest, Laravel Pint, ESLint, Prettier, GitHub Actions (tests and lint) |

## Project structure

```
app/
  Http/Controllers/   FileHandler, QuizController, StudyBuddyController,
                      ReadBuddyController, QuestionDraftController,
                      ModuleController, MasteryController, AttemptController, ...
  Services/           ChunkQuestionGeneratorService, MasteryProgressService,
                      GradingService, FallbackAIService, MetaAIService, ChatGPT,
                      GroqService, GeminiService, DeepSeekService,
                      PDF/DOCX/PPTX readers, FileConversionService, TextFileChunkReader
  Models/             PDF, DOC, DOCX, PPT, PPTX, Quiz, QuizAttempt, QuizResponse,
                      Module, ModuleFile, QuestionComplexity, ObjectiveQuestion,
                      TheoryQuestion, StudyBuddySession, ...
  Factories/          File model factory/finder (maps file type -> model)
resources/js/         Inertia pages, layouts and components (React + TS)
routes/               web.php, api.php, auth.php, settings.php
database/             migrations, seeders
docs/                 Additional documentation (see docs/API.md)
tests/                Pest feature and unit tests
```

For the frontend navigation map and backend API endpoints, see [docs/API.md](docs/API.md).

## Getting started

### Prerequisites

- PHP 8.2+ with the usual Laravel extensions, and Composer
- Node.js 22+ and npm

### Installation

```bash
git clone https://github.com/Anjolaanuoluwapo101/FlashCard.git
cd FlashCard

composer install
npm install

cp .env.example .env
php artisan key:generate

touch database/database.sqlite   # on Windows: type nul > database\database.sqlite
php artisan migrate --seed
```

### Run in development

```bash
composer run dev
```

This starts the Laravel server, the queue listener and Vite together. Run `composer run dev:ssr` instead for Inertia server-side rendering.

### Configuration

Key `.env` settings:

| Variable | Purpose |
|---|---|
| `DB_CONNECTION` | defaults to `sqlite` |
| `QUEUE_CONNECTION`, `CACHE_STORE`, `SESSION_DRIVER` | all default to `database` |
| `FILE_CONVERSION_BASE_URL` | service used to convert Office files to PDF |
| `AI_PROVIDER` | default AI provider: `groq`, `gemini`, `deepseek`, `meta`, `openai` |
| `GROQ_API_KEY`, `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, `OPENAI_API_KEY` | optional fallback provider keys |
| `MAX_FILES_PER_UPLOAD` | max files per upload (default `2`) |
| `MAX_FILE_SIZE_MB` | max size per uploaded file in MB (default `5`) |

### Tests and code quality

```bash
composer test          # Pest
npm run lint           # ESLint
npm run format:check   # Prettier
npm run types          # TypeScript check
```

## License

MIT
