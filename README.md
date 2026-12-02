# FlashCard

An AI-powered study tool that turns your documents into quizzes and guided study sessions. Upload a PDF, Word or PowerPoint file, and FlashCard splits it into chunks and generates objective (multiple-choice) and theory (open-ended) questions from each one.

Built with Laravel 12, Inertia.js and React 19.

## Features

- **Document upload:** accepts `.pdf`, `.docx` and `.pptx`. Office files are converted to PDF through an external conversion service, and text is then extracted and stored. Uploads are de-duplicated by content hash. Limited to `MAX_FILES_PER_UPLOAD` files of `MAX_FILE_SIZE_MB` MB each (defaults 2 / 5).
- **Modules:** group uploaded documents into subjects so related material stays together. A single quiz can pull chunks from several modules.
- **Chunked question generation:** extracted text is read in chunks (2,800 characters by default). Each chunk gets objective and/or theory questions from an LLM, and the results are cached so a chunk is never generated twice. Generation runs as a queued job (`GenerateQuizQuestionsJob`) that the browser polls for progress, so a long quiz never holds a request open.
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
| Data | SQLite for local development, PostgreSQL (Neon) in production; database-backed queue, cache and sessions; S3-compatible object storage (Cloudflare R2) for uploaded files |
| Deployment | Docker (nginx + php-fpm on PHP 8.3 under supervisord), Render |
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
  Jobs/               GenerateQuizQuestionsJob, GradeQuizJob, ConvertFileToPdfJob
  Factories/          File model factory/finder (maps file type -> model)
resources/js/         Inertia pages, layouts and components (React + TS)
routes/               web.php, api.php, auth.php, settings.php
database/             migrations, seeders
docker/               nginx, php-fpm, supervisord config and the container entrypoint
Dockerfile            Production image (see Deployment)
render.yaml           Optional Render blueprint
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
| `DB_CONNECTION` | defaults to `sqlite`; use `pgsql` with `DB_URL` in production |
| `QUEUE_CONNECTION`, `CACHE_STORE`, `SESSION_DRIVER` | all default to `database`; production starts with `QUEUE_CONNECTION=sync` |
| `FILESYSTEM_DISK`, `AWS_*` | `s3` plus S3-compatible credentials (R2) for uploads. Required on hosts with an ephemeral disk |
| `INERTIA_SSR_ENABLED` | server-side rendering toggle, defaults to `true`; set `false` where no SSR server runs |
| `FILE_CONVERSION_BASE_URL` | service used to convert Office files to PDF |
| `AI_PROVIDER` | default AI provider: `groq`, `gemini`, `deepseek`, `meta`, `openai` |
| `GROQ_API_KEY`, `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, `OPENAI_API_KEY` | optional fallback provider keys |
| `MAX_FILES_PER_UPLOAD` | max files per upload (default `2`) |
| `MAX_FILE_SIZE_MB` | max size per uploaded file in MB (default `5`) |

## Deployment

The app ships as one Docker image (`Dockerfile`): a multi-stage build on PHP 8.3 that runs nginx and php-fpm under supervisord and listens on `$PORT`. It is deployed to Render as a Docker web service with Neon Postgres. On start, `docker/entrypoint.sh` caches config, routes and views, runs `php artisan migrate --force` (skip with `RUN_MIGRATIONS=false`), then starts supervisord.

Set these in the host's environment (never commit them):

| Variable | Purpose |
|---|---|
| `APP_KEY`, `APP_URL`, `APP_ENV=production`, `APP_DEBUG=false` | generate the key with `php artisan key:generate --show`; paste it without terminal color codes |
| `DB_CONNECTION=pgsql`, `DB_URL` | Postgres connection string with `sslmode=require` |
| `DB_MIGRATE_URL` | optional; used only for the migration step on start |
| `FILESYSTEM_DISK=s3`, `AWS_*` | file storage |
| `LOG_CHANNEL=stderr` | logs appear in the host's log stream |
| `INERTIA_SSR_ENABLED=false` | no SSR server in the container |
| `RUN_QUEUE_WORKER=true` | optional in-container queue worker; needs `QUEUE_CONNECTION=database` |

Things that bite:

- **Use Neon's direct connection URL** (the host without `-pooler`) for `DB_URL`. Through the pooler, Laravel's cache and rate-limiter transactions fail on Postgres, which makes registration return a 500.
- **`QUEUE_CONNECTION=sync`** runs jobs after the response is sent, which works under php-fpm. Before switching to `database`, raise `DB_QUEUE_RETRY_AFTER` above the longest job timeout (1800 seconds for question generation), or long jobs run twice.
- **Pin the base image to a current PHP 8.3 patch release.** Rebuild when PHP publishes security fixes, and check the version in the build log.
- The Render free plan sleeps when idle and is a poor fit for long generation runs.

### Tests and code quality

```bash
composer test          # Pest
npm run lint           # ESLint
npm run format:check   # Prettier
npm run types          # TypeScript check
```

## License

MIT
