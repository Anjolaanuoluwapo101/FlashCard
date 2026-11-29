# FlashCard - Navigation & API Reference

## Overview

This document maps the frontend navigation and backend API endpoints for the FlashCard application.

**Tech Stack:** Laravel 12 (backend) + React 19 + TypeScript (frontend) using Inertia.js.

**Authentication:** Sanctum API tokens with verified middleware.

---

## Frontend Navigation

### Main Navigation Menu

The application uses a sidebar layout. The primary navigation items are:

| Item | Route |
|------|-------|
| Dashboard | `/dashboard` |
| Quiz Studio | `/file/show` |
| Read Buddy | `/read-buddy` |
| Study Buddy | `/study-buddy` |
| Quiz History | `/quiz/attempts` |
| Mastery | `/mastery` |
| Upload Files | `/file/upload` |

### Feature Pages (Internal Navigation)

These pages are reached via links and workflow steps inside the app:

| Page | Route | Description |
|------|------|-------------|
| File Upload | `/file/upload` | Upload PDF/DOCX/PPTX files and assign them to a module |
| File Manipulation | `/file/show` | Select files/chunks across modules and build a quiz |
| Quiz Attempt | `/quiz/attempt/{linkId}` | Take a quiz (by link ID) |
| Mastery | `/mastery` | Mastery trend chart and weak-area heatmap |
| Gemini Demo | `/gen-ai/gemini/view` | AI integration demo |

**Authentication & Settings** (from `routes/auth.php` & `routes/settings.php`):
- Login, Register, Forgot Password, Reset Password, Verify Email, Confirm Password
- Settings: Profile, Password, Appearance

---

## Backend API Endpoints

All endpoints require `auth:sanctum` and `verified` middleware unless stated otherwise.

### File Management

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| GET | `/file/upload` | Closure | Show upload form |
| POST | `/file/upload` | `FileHandler@upload` | Upload and process file |
| GET | `/file/questions` | Closure | **Missing page** `FileQuestions` (route exists but page file not found) |
| POST | `/file/questions` | `FileHandler@getQuestions` | Retrieve generated questions for a file |
| POST | `/file/generate-chunks` | `FileHandler@generateChunks` | Split file text into chunks |
| GET | `/file/list` | `FileHandler@listUserFiles` | List all files for authenticated user |
| GET | `/file/{fileId}/signed-url` | `FileHandler@signedUrl` | Time-limited signed URL for a stored PDF (Read Buddy) |
| GET | `/file/{fileId}/module` | `FileHandler@moduleForFile` | Module a file belongs to (Read Buddy breadcrumb) |
| GET | `/file/show` | Closure | Show file manipulation UI (`FileManipulation`) |

### Quiz

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| GET | `/quiz/create` | Closure | Show quiz creation form (`quiz/QuizCreation` page - component exists but page file not found) |
| POST | `/quiz/create` | `QuizController@createQuiz` | Create a new quiz instance |
| GET | `/quiz/list` | `QuizController@getUserQuizzes` | Get all quizzes created by user (JSON) |
| GET | `/quiz/generate/questions/{linkId}` | `QuizController@generateAllQuestionsForQuiz` | Generate questions for all selected chunks |
| GET | `/quiz/generate/progress/{linkId}` | `QuizController@getQuizGenerationProgress` | Check question generation progress |
| POST | `/quiz/questions/{linkId}` | `QuizController@getQuizQuestions` | Fetch quiz questions by quiz link ID |
| POST | `/quiz/submit/{linkId}` | `QuizController@submitQuiz` | Submit quiz answers and record result |
| GET | `/quiz/attempt/{linkId}` | Closure | Show quiz attempt page (validates generation progress first) |
| GET | `/quiz/attempts/` | `AttemptController@index` | Paginated attempt history + module mastery progress |
| GET | `/quiz/attempts/{id}` | `AttemptController@show` | Detailed attempt results (eager-loaded questions) |

### StudyBuddy

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| GET | `/study-buddy/` | Closure | Show StudyBuddy main page |
| POST | `/study-buddy/upload` | `StudyBuddyController@upload` | Upload file for study session |
| POST | `/study-buddy/start-session` | `StudyBuddyController@startSession` | Start or resume a StudyBuddy session |
| GET | `/study-buddy/next-question/{sessionId}/{step}/{filter?}` | `StudyBuddyController@nextQuestion` | Get next question in session (supports filtering) |
| POST | `/study-buddy/toggle-mode/{sessionId}` | `StudyBuddyController@toggleMode` | Switch between objective and theory modes |
| POST | `/study-buddy/tag-complexity/{sessionId}/{questionId}` | `StudyBuddyController@tagComplexity` | Tag a question with complexity level (1-3) |
| POST | `/study-buddy/submit-answer/{sessionId}/{questionId}` | `StudyBuddyController@submitAnswer` | Submit an answer and check correctness |

### ReadBuddy

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| GET | `/read-buddy/` | Closure | Show ReadBuddy page |
| POST | `/read-buddy/notes` | `ReadBuddyController@saveNotes` | Save notes associated with a PDF key |
| GET | `/read-buddy/notes/{pdf_key}` | `ReadBuddyController@loadNotes` | Load notes for a specific PDF |
| PUT | `/read-buddy/notes/{note}` | `ReadBuddyController@updateNote` | Update a note |
| DELETE | `/read-buddy/notes/{note}` | `ReadBuddyController@destroyNote` | Delete a note |
| POST | `/read-buddy/drawings` | `ReadBuddyController@storeDrawing` | Save a per-page drawing |
| GET | `/read-buddy/drawings/{pdf_key}` | `ReadBuddyController@loadDrawings` | Load drawings for a PDF |

### Modules

Modules are student-created subject containers; quizzes may span several modules.

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| GET | `/module` | `ModuleController@index` | List the user's modules (JSON) |
| POST | `/module` | `ModuleController@store` | Create a module |
| GET | `/module/{module}` | `ModuleController@show` | Show a module with its files |
| PUT | `/module/{module}` | `ModuleController@update` | Rename/edit a module |
| DELETE | `/module/{module}` | `ModuleController@destroy` | Delete a module |
| POST | `/module/{module}/files` | `ModuleController@addFile` | Attach a file to a module |
| DELETE | `/module/{module}/files/{moduleFile}` | `ModuleController@removeFile` | Detach a file from a module |

### Mastery

Derived from `question_complexities`: complexity 3 = mastered, 1 = struggling.

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| GET | `/mastery` | Closure | Mastery progress page |
| GET | `/mastery/data` | `MasteryController@data` | Module progress, 30-day trend, weak-area heatmap (JSON) |

### Dashboard

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| GET | `/dashboard` | Closure | Dashboard page |
| GET | `/dashboard/data` | `DashboardController@getDashboardData` | Modules, in-progress draft, recent attempts, weak areas (JSON) |

### Drafts

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| POST | `/draft/save` | `QuestionDraftController@save` | Save draft of an in-progress answer |
| GET | `/draft/load` | `QuestionDraftController@load` | Load saved draft for a question |

### Settings

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| POST | `/settings/ai-model` | `UserAiModelSettingController@update` | Update user's preferred AI model |

### AI Providers

`AIServiceInterface` is implemented by `MetaAIService`, `DeepSeekService`,
`GroqService`, `GeminiService` and `ChatGPT` (OpenAI-compatible).
`AIServiceProvider` binds the interface to `FallbackAIService`, which resolves
a provider per request in this order:

1. The authenticated user's saved provider + encrypted API key (`user_ai_model_settings.api_key`)
2. `config('ai.default')`
3. The priority chain: `groq` → `gemini` → `deepseek` → `meta` → `openai`

### Misc Endpoints

| Method | URI | Purpose |
|--------|-----|---------|
| GET | `/` | Render welcome page |
| GET | `/dashboard` | Render dashboard page |
| GET | `/user` | Return authenticated user data (JSON) |

---

## Frontend–Backend Mapping

| Frontend Page | Backend Endpoints Used |
|---------------|-----------------------|
| **FileUpload** | `POST /file/upload`, `GET /module` |
| **FileManipulation** | `GET /file/list`, `POST /file/generate-chunks`, `POST /file/{fileId}/signed-url` |
| **QuizCreation** | `POST /quiz/create`, `GET /quiz/generate/questions/{linkId}`, `GET /quiz/generate/progress/{linkId}` |
| **QuizAttempt** | `POST /quiz/questions/{linkId}`, `POST /quiz/submit/{linkId}` |
| **StudyBuddy** | `POST /study-buddy/upload`, `POST /study-buddy/start-session`, `GET /study-buddy/next-question/...`, `POST /study-buddy/toggle-mode/...`, `POST /study-buddy/tag-complexity/...`, `POST /study-buddy/submit-answer/...` |
| **ReadBuddy** | `GET /file/{fileId}/signed-url`, `GET /file/{fileId}/module`, `POST /read-buddy/notes`, `GET /read-buddy/notes/{pdf_key}`, `POST /read-buddy/drawings` |
| **Dashboard** | `GET /dashboard/data` |
| **Quiz History** | `GET /quiz/attempts`, `GET /quiz/attempts/{id}` |
| **Mastery** | `GET /mastery/data` |

---

## Notes

- `AttemptController` and `MasteryController` return JSON when the request sends
  `Accept: application/json` (this is how their tests drive them), and render the
  Inertia page otherwise.
- `FileHandler@moduleForFile` accepts `file_type` as either a short name (`pdf`)
  or a full class name (`App\Models\PDF`) and normalises it internally.
- All routes are defined in `routes/web.php`. Additional authentication routes are in `routes/auth.php` and `routes/settings.php`.

---

*Last updated: 2026-11-30*
