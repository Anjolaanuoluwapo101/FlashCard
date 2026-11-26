# FlashCard

An AI-powered study tool that turns your documents into quizzes and guided study sessions. Upload a PDF, Word or PowerPoint file, and FlashCard splits it into chunks and generates objective (multiple-choice) and theory (open-ended) questions from each one.

Built with Laravel 12, Inertia.js and React 19.

## Features

- **Document upload:** accepts `.pdf`, `.doc`, `.docx`, `.ppt` and `.pptx`. Office files are converted to PDF through an external conversion service, and text is then extracted and stored. Uploads are de-duplicated by content hash.
- **Chunked question generation:** extracted text is read in chunks (1,000 characters by default). Each chunk gets objective and/or theory questions from an LLM, and the results are cached so a chunk is never generated twice.
- **Quizzes:** build a quiz from selected chunks. You can choose the question format (`objective`, `theory` or `mixed`), set a title, description, time limit, start/end window and an optional passcode. Each quiz gets a shareable link and tracks generation progress. Attempts are submitted and recorded.
- **Study Buddy:** a session-based study mode that steps through a quiz chunk by chunk. You can toggle between objective and theory modes, tag questions by complexity, and submit answers for checking.
- **Read Buddy:** an in-browser PDF reader with notes, saved per user and per document.
- **Question drafts:** save and reload work-in-progress question sets.
- **AI model settings:** per-user configuration for the AI model used.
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
                      ReadBuddyController, QuestionDraftController, ...
  Services/           ChunkQuestionGeneratorService, MetaAIService, ChatGPT,
                      PDF/DOCX/PPTX readers, FileConversionService, TextFileChunkReader
  Models/             PDF, DOC, DOCX, PPT, PPTX, Quiz, QuizAttempt,
                      ObjectiveQuestion, TheoryQuestion, StudyBuddySession, ...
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

### Tests and code quality

```bash
composer test          # Pest
npm run lint           # ESLint
npm run format:check   # Prettier
npm run types          # TypeScript check
```

## License

MIT
