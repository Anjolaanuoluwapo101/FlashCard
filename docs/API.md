# FlashCard - Navigation & API Reference

## Overview

This document maps the frontend navigation and backend API endpoints for the FlashCard application.

**Tech Stack:** Laravel 12 (backend) + React 19 + TypeScript (frontend) using Inertia.js.

**Authentication:** Sanctum API tokens with verified middleware.

---

## Frontend Navigation

### Main Navigation Menu

The application uses a sidebar/header layout. The primary top-level navigation includes only:

| Item | Route |
|------|-------|
| Dashboard | `/dashboard` |

Additional external links appear in the footer and user menu:
- Repository (GitHub)
- Documentation (Laravel)

### Feature Pages (Internal Navigation)

These pages are accessed via buttons/links within the app (not the top-level menu):

| Page | Route | Description |
|------|------|-------------|
| Welcome | `/` | Landing page |
| File Upload | `/file/upload` | Upload PDF/DOCX/PPTX files |
| File Manipulation | `/file/show` | Manage file chunks and generate questions |
| Quiz Creation | `/quiz/create` | Create a new quiz from selected chunks |
| Quiz Attempt | `/quiz/attempt/{linkId}` | Take a quiz (by link ID) |
| StudyBuddy | `/study-buddy/` | Adaptive spaced repetition mode |
| ReadBuddy | `/read-buddy/` | PDF reading with note-taking |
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

### Drafts

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| POST | `/draft/save` | `QuestionDraftController@save` | Save draft of an in-progress answer |
| GET | `/draft/load` | `QuestionDraftController@load` | Load saved draft for a question |

### Settings

| Method | URI | Controller | Purpose |
|--------|-----|------------|---------|
| POST | `/settings/ai-model` | `UserAiModelSettingController@update` | Update user's preferred AI model |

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
| **FileUpload** | `POST /file/upload`, `POST /file/generate-chunks` |
| **FileManipulation** | `GET /file/list`, `POST /file/questions` |
| **QuizCreation** | `POST /quiz/create`, `GET /quiz/generate/questions/{linkId}`, `GET /quiz/generate/progress/{linkId}` |
| **QuizAttempt** | `POST /quiz/questions/{linkId}`, `POST /quiz/submit/{linkId}` |
| **StudyBuddy** | `POST /study-buddy/upload`, `POST /study-buddy/start-session`, `GET /study-buddy/next-question/...`, `POST /study-buddy/toggle-mode/...`, `POST /study-buddy/tag-complexity/...`, `POST /study-buddy/submit-answer/...` |
| **ReadBuddy** | `POST /read-buddy/notes`, `GET /read-buddy/notes/{pdf_key}` |
| **Dashboard** | Possibly `GET /file/list` (to show user's files/quizzes) |

---

## Notes

- Some routes reference page components that are not present in `resources/js/pages/` (e.g., `FileQuestions`, `quiz/QuizCreation`). Those may be implemented as React components under `resources/js/components/` instead, or are planned for future development.
- The navigation is intentionally minimal; users primarily navigate through internal links and workflow steps from the Dashboard.
- All routes are defined in `routes/web.php`. Additional authentication routes are in `routes/auth.php` and `routes/settings.php`.

---

*Last updated: 2025-04-22 (auto-generated scan)*
