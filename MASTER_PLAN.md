# FlashCard Master Plan: Module-Based Student Platform

## Vision
Students organize documents into **Modules** (subjects/courses), choose their own AI provider (Groq, Gemini, DeepSeek, MetaAI, ChatGPT) with their own encrypted API key, build quizzes across one or many modules, take formal attempts, review mistakes in Study Buddy, and track mastery per module — all using existing tables with minimal additions.

## Core Constraints
- **No new features** — re-tailor existing features to sync together
- **Students only** — no teacher/student roles, no classes, no multi-tenancy beyond modules
- **Modules** = student-created subject containers; files live under modules; quizzes can span multiple modules
- **Per-user AI provider selection** — each student provides their own encrypted API key
- **Rate limiting** — tracked per-user-per-provider; fallback chain on 429
- **Multi-upload** — max 2 files per upload (env), max 5MB per file (env), PDF/PPTX/DOCX only; reject PPT/DOC with clear error
- **Storage** — Vercel Blob (S3-compatible), private uploads + signed URLs for Read Buddy

## Configuration (`.env`)
```
MAX_FILES_PER_UPLOAD=2
MAX_FILE_SIZE_MB=5
AI_PROVIDER_PRIORITY=groq,gemini,deepseek,meta,chatgpt
FILESYSTEM_DISK=s3
```

---

## Phase 0: AI Provider System + Rate Limiting + Critical Bug Fixes

### AI Providers
- Refactor `ChatGPT.php` → implement `AIServiceInterface`
- Create `GroqService.php` (priority 1) → implement `AIServiceInterface`
- Create `GeminiService.php` (priority 2) → implement `AIServiceInterface`
- Add `groq`, `gemini`, `openai` blocks to `config/ai.php`
- Update `AIServiceProvider::register()`:
  1. Resolve from `UserAiModelSetting` (per-user provider + encrypted key)
  2. Fall back to `config('ai.default')`
  3. Fallback chain: Groq → Gemini → DeepSeek → MetaAI → ChatGPT
- Add encrypted `api_key` column to `UserAiModelSetting` (salt + hash)
- Create `user_ai_rate_limits` table: `user_id`, `provider`, `requests_count`, `tokens_count`, `window_start`, `reset_at`
- Rate limit middleware/check before each AI call; parse 429 + `Retry-After`; auto-fallback on rate limit
- Fix Bug #8: `GradingService` hardcoded to `DeepSeekService` → inject `AIServiceInterface`
- Fix Bug #9: `AIServiceProvider` ignores `UserAiModelSetting`

### Critical Bug Fixes
- Fix Bug #1: Remove `unique(['user_id', 'quiz_id'])` from `quiz_attempts` (enable retakes)
- Fix Bug #2: Add `total_score`, `objective_score`, `theory_score`, `grading_status`, `graded_at` columns to `quiz_attempts`
- Fix Bug #3: `storage_text_file_path` → `stored_text_file_path` in `FileChunkQuestion::getChunkText()`
- Fix Bug #4: `app($fileType)` → proper Eloquent model instantiation in `FileChunkQuestion::getChunkText()`
- Fix Bug #5: `file_exists()` → `Storage::disk()->exists()` in `PDFReader.php`
- Fix Bug #6: Disk default → respect `FILESYSTEM_DISK` in `TextFileChunkReader`

---

## Phase 1: Multi-Upload Validation + Module Foundation

### Multi-Upload
- `FileUploadRequest`: enforce `max_files_per_upload=2` (env), `max_file_size=5MB` (env), `allowed_file_types` (PDF, PPTX, DOCX only)
- Reject PPT/DOC with clear error message (no silent deletion)

### Module Foundation
- Create `modules` table: `id`, `user_id`, `name`, `description` (nullable), `created_at`, `updated_at`
- Create `module_files` pivot table: `id`, `module_id`, `file_type`, `file_id`, `added_at`
- Module CRUD: create, rename, delete module
- Module list page: cards showing name, file count, question count, mastery %
- Default "Unassigned" bucket for files not yet in a module

---

## Phase 2: Upload → Module Funnel + Storage Fixes

### Upload Funnel
- `FileUpload.tsx`: post-upload, assign files to module → navigate to `FileManipulation` with files pre-selected
- Auto-generate chunks on upload via `FileHandler::generateChunks` (per file, per-file success/failure)
- `FileManipulation.tsx`: file grid organized by module

### Storage Fixes (Vercel Blob / S3)
- Fix Bug #11: `ReadBuddy.tsx` — resolve `stored_pdf_file_path` to signed URL via S3/Vercel Blob
- Fix Bug #12: Filter Read Buddy library to PDFs only (or converted files with valid paths)
- Standardize all storage reads on `s3` disk (no `local` fallbacks)

---

## Phase 3: Dashboard = Module Command Center
- Dashboard cards per module: progress %, "Continue studying" → Study Buddy, "Weak areas" → complexity 1 questions, recent files
- "Resume in-progress quiz" → `QuestionDraft` → `QuizAttempt`
- "Review last attempt" → wrong answers → Study Buddy

---

## Phase 4: Multi-Module Quiz Creation + Retake
- Select module(s) → see all chunks → pick across files → build quiz
- `allow_retake` toggle on `quizzes` + `quizcreation.tsx`
- Retake logic enforced (Bug #1 already fixed in Phase 1)

---

## Phase 5: Quiz Attempt → Study Buddy Sync (Learning Loop)

### Weak-Answer Sync
- Weak-answer set computation after submit (`quiz_responses` where `is_correct = false`)
- "Review my mistakes" → Study Buddy weak-only filter
- `nextQuestion` ordering: wrong-first → complexity 1 → everything else; multi-module aware
- `submitAnswer` updates `question_complexity` (right → toward 3, wrong → toward 1)

### Study Buddy Fixes
- Fix Bug #14: `current_chunk` vs `current_chunk_index` consistency in `StudyBuddyController`
- Fix Bug #15: Update `current_mode` on session resume
- Fix Bug #16: Timer starts at quiz access (keep current behavior)

---

## Phase 6: Read Buddy → Module Context
- Module breadcrumb in Read Buddy
- "Create quiz from this document/module" → pre-select chunks in `FileManipulation`
- Notes as quiz source material
- Delete `PDFReader2.tsx` and `PDFReaderAI.tsx` (dead code)
- Clean up `PDFReader.tsx` unused imports

---

## Phase 7: Attempt History + Mastery Progress
- Per-chunk breakdown on attempt results
- Fix Bug #18: Eager load questions in `AttemptController::show()`
- Module mastery chart over time
- Weak-area heatmap per module/chunk

---

## Student Journey (End-to-End)

```
Create module "Biology 101"
    ↓
Choose Groq as AI provider, enter encrypted API key in Settings
    ↓
Upload cell_structure.pdf + genetics.pptx (max 2 files, max 5MB each, PDF/PPTX/DOCX only)
    ↓
Files auto-assigned to Biology 101 → auto-chunked → Groq generates questions (rate limits checked per call)
    ↓
Dashboard: "Biology 101 — 42 chunks, 12 questions, 60% mastered"
    ↓
Click module → Read cell_structure.pdf in Read Buddy (signed URL) → take notes on page 12
    ↓
"Create quiz from my notes" → pre-selects those chunks in FileManipulation
    ↓
Take "Midterm Prep" quiz (multi-file) → wrong answers → "Review my mistakes" → Study Buddy drills only those
    ↓
Each correct answer raises question_complexity; module mastery % updates
    ↓
Dashboard: "Biology 101 — 75% mastered — continue studying"
```

---

## Git State
- **Branch:** `feature/module-platform`
- **Last commit:** `f9c11ae` on `main` (dashboard fix, TS errors, module files)
- **Working tree:** Clean

---

## Next Action
Implement **Phase 0**: AI Provider System + Rate Limiting + Critical Bug Fixes.