# FlashCard — Codebase Bug Report (merged, 2026-12-01)

Diagnosis-only (Laravel 12 + Inertia + React/TS). Four audit passes merged: original report, re-verification, targeted audit of unverified areas, and a sweep of auth/models/frontend/deps.
Legend: `[Confirmed]` = verified in code; `[Suspected]` = likely, not fully traced; `[Unverified]` = carried over, not re-checked.
Nothing was executed (no tests, no migrations). Confirm migration claims with `php artisan migrate:status` before relying on them.
Fix order is at the bottom.

## Remediation status (branch `fix/bug-report`)

| Phase | Scope | State |
|---|---|---|
| 2–5 | C1–C6, H6–H9, small correctness fixes | Committed |
| 6 | H1–H5: log redaction, attempt race lock, converter default, AI settings/key handling, rate limits | Committed (89f84ae) |
| 7 | N+1 removal in mastery and quiz list; mastery cache with per-user version invalidation | Committed (31d2134) |
| 8 | Error/retry states, debug leftovers removed, `dangerouslySetInnerHTML` pagination XSS path replaced | Implemented, uncommitted |
| 9 | Dead files, unused npm deps and `laravel/jetstream` removed | Implemented, uncommitted |
| 10 | Verification | 137 tests, `tsc` and build pass |

Still open or untested:
- Row locks (H3) are not exercised by tests; SQLite ignores `lockForUpdate`.
- Question generation still streams inside the request (H2, partial).
- About 45 `any` types remain (PDFReader, profile, thirdpartyapis).
- Old copies under `storage/app/public/{originals,processed_texts}` are not deleted.
- `composer audit` reports 61 advisories across 16 packages (pre-existing; not addressed).
- `AI_RATE_LIMIT_PER_MINUTE` is not documented in `.env.example`.

---

## CRITICAL

### C1. Quiz answers leaked to the client before submission `[Confirmed]`
- `ObjectiveQuestion` / `TheoryQuestion` have no `$hidden` for `answer`.
- `QuizController@getQuizQuestions` returns `$questionsPage` raw (`QuizController.php:232`); `StudyBuddyController@nextQuestion` returns `'question' => $q` raw (`:344`, `:390`).
- Fix: `protected $hidden = ['answer']` on both models; select only needed columns on pre-submit endpoints.

### C2. Passcode bypass on quiz submission/drafting `[Confirmed]`
- `submitQuiz` (`QuizController.php:500+`) checks neither passcode nor availability window; only `getQuizQuestions` does (`:119-134`).
- `QuestionDraftController@save/load` validate only `exists:quizzes,id` (`:24`, `:47`). A draft created via `/draft/save` starts the attempt clock.
- Fix: shared helper enforcing passcode + window in `submitQuiz` and draft endpoints.

### C3. Cross-user file access via global hash dedupe `[Confirmed]`
- `FileHandler::upload` looks up by `hash` with no `user_id` scope (`FileHandler.php:88,113,125,137,149`), returns the other user's record (`'existing' => $existing`), and `readChunk($existing)` (`:97`) mutates and saves their `position`.
- `FileModelFinder::findByHash` is also unscoped.
- Fix: scope all hash lookups by `user_id`; never save foreign models.

### C4. "Upload to module" silently does nothing `[Confirmed]`
- `FileUploadRequest.php:22` validates `module_id`; `FileHandler::upload()` never uses it (only `moduleForFile` at `:478,485`). No frontend code calls `module.addFile`, so `module_files` stays empty (dashboard `file_count`, `MasteryProgressService`, `ModuleController@show` all show nothing).
- Fix: on upload with owned `module_id`, `ModuleFile::updateOrCreate(['module_id','file_type','file_id'])`, or have `FileManipulation.tsx` call `module.addFile`.

### C5. IDOR: foreign chunks and files `[Confirmed]`
- `createQuiz` validates `chunk_ids.*` only as `exists:file_chunk_questions,id` (`QuizController.php:39`).
- `ModuleController@addFile` validates `file_id` only as `required|integer` (`:82`); file type existence not checked either.
- Fix: scope chunks to `user_id`; validate file exists in the matching table and belongs to the user.

### C6. Quiz passcode hash and full quiz leaked `[Confirmed]`
- `StudyBuddyController@startSession` does `Quiz::where('id',…)->first()` (`:49`) with no ownership check and returns the full model (`:78`). `Quiz` has no `$hidden` for `passcode`.
- `getUserQuizzes` (`QuizController.php:245-287`) also returns passcode hashes.
- `chunkProgress` (`:214`) has no ownership check (currently unrouted).
- Fix: `protected $hidden = ['passcode']` on `Quiz`; ownership-check StudyBuddy quiz lookups.

---

## HIGH

### H1. Generated answers written to logs `[Confirmed, narrowed]`
- `ChunkQuestionGeneratorService.php:150` logs the generated `questions` array (with answers).
- `TextFileChunkReader` was checked: it logs only paths, sizes, offsets — no chunk text. Original claim about source text is stale.

### H2. Synchronous heavy work in HTTP requests `[Confirmed]`
- `QuizController.php:580` `GradeQuizJob::dispatchSync`; `createQuiz` and `StudyBuddyController@upload` run chunking + AI generation in-request. `routes/console.php` only has `inspire` (the `PrewarmTransformersModel` command exists in `app/Console/Commands` but is not scheduled).
- Fix: queue grading/generation, add HTTP timeouts, prewarm the summarizer.

### H3. Duplicate submitted attempts (race) `[Confirmed]`
- Unique `(user_id, quiz_id)` was dropped for retakes; `submitQuiz` still does check-then-insert with no transaction/lock.

### H4. Third-party converter by default; upload can hang `[Confirmed]`
- `config/services.php:39` defaults `FILE_CONVERSION_BASE_URL` to `https://convert-to-pdf-q0xg.onrender.com`; user PPTX/DOCX content is POSTed there.
- `waitForServiceReady` (`FileConversionService:23-37`) polls up to 30 × (5s timeout + 2s sleep) ≈ 3.5 min synchronously; poll loop at `:94` also sleeps. Whether the upload POST has its own timeout was not checked.
- Fix: self-host or make optional, add timeouts, queue the work.

### H5. User AI settings/API keys `[Partly confirmed]`
- `HandleInertiaRequests.php:57` shares full `userAiModelSettings` on every page; no `$hidden`.
- `api_key` column exists (migration `2026_11_29_000003`) but is not in `$fillable`/`$casts`, nothing writes it → leak is theoretical today; if ever populated it is plaintext, with no `encrypted` cast.
- `FallbackAIService.php:42-49` calls `$setting->ai_model` but the relation is `aiModel` → user-key branch is dead/broken. `DeepSeekService`/`MetaAIService` constructors take no key anyway.
- `UserAiModelSettingController` accepts unvalidated `params` and returns `back()`.
- Fix: `$hidden = ['api_key','params']`, `encrypted` cast, whitelist `params`, fix relation name or remove the dead branch.

### H6. Broken Inertia routes (missing pages) `[Confirmed]`
- `routes/web.php:84` `/quiz/create` renders `quiz/QuizCreation` and `:36` `/file/questions` renders `FileQuestions`; neither page file exists. Real component is `components/quiz/quizcreation.tsx`.
- Fix: repoint or remove.

### H7. Login returns a token and revokes other sessions `[Confirmed]`
- `Auth/AuthenticatedSessionController@store` (web `POST /login`) returns JSON with a plaintext Sanctum token instead of redirecting, and runs `tokens()->delete()` on every login → logging in on one device revokes all others.

### H8. DOCX table-name drift — DOWNGRADED to LOW `[Verified 2026-12-01]`
- `migrate:status` shows all migrations ran. The table is `docx` in the create migration, the `add_user_id` `up()` (line 27) and the stored_pdf_file_path migration — the original claim that `up()` targets `docxs` was wrong.
- Only `2025_05_30_000001_add_user_id_to_files.php` `down()` (line 51) uses `docxs`, so rolling that migration back would fail. The position migration loops over table names and was not checked.
- Still open: `DOCX`/`DOC` models lack `user_id` in `$fillable` (PDF/PPT/PPTX have it).

### H9. Mastery/complexity data is global, not per user `[Confirmed]`
- `question_complexities` has no `user_id`; unique key is `(question_id, question_type)` (`2025_06_11_000000_create_question_complexities_table.php:20`). Two users overwrite each other and `MasteryProgressService` shows wrong mastery/weak areas. Extends M5.

---

## MEDIUM

- **M1 `[Confirmed]`** `getQuizGenerationProgress` reads `$quiz->user_id` (`QuizController.php:414`) before the null check (`:418`) → 500 on unknown link.
- **M2 `[Confirmed]`** `quizgenerationprogress.tsx:31` POSTs `/quiz/{linkId}/generate-all-questions`, which has no route; real route is `GET /quiz/generate/questions/{linkId}` (side-effecting GET, streamed, unthrottled, can race on `generation_progress`).
- **M3 `[Confirmed]`** `routes/web.php:~76,80` `quiz.index` closure uses `echo` instead of `return redirect()`.
- **M4 `[Confirmed]`** `StudyBuddyController.php:118` `echo $hash;` corrupts the JSON response; quiz created without `question_format`; `link_id = bin2hex(random_bytes(8))` (64-bit) vs UUID elsewhere.
- **M5 `[Confirmed]`** `tagComplexity`/`submitAnswer` accept any question id (not checked against the session's quiz); per-question query in `nextQuestion` (`:340`). `QuestionComplexity` `$attributes complexity='easy'` conflicts with the integer 1–3 column (`?? 2` in controller); no `$casts`.
- **M6 `[Confirmed]`** `FileHandler.php:381` `app($fileType)::find($fileId)` — arbitrary class from request, no ownership check (DoS via chunking another user's file). Fix with a whitelist like `signedUrl:402-409` plus ownership.
- **M7 `[Confirmed]`** `config/filesystems.php:35` `local` root is `storage/app/public` (public if `FILESYSTEM_DISK=local`). `FileHandler::upload` returns unsigned `Storage::url` (`:200-254`) while `signedUrl` (`:426`) uses `temporaryUrl`; `PDF.php:30` accessor returns unsigned S3 URL.
- **M8 `[Confirmed]`** `questions.tsx:151,171,210` `setTimeout(saveAnswers, 100)` with a stale closure → last answer can be lost.
- **M9 `[Partly confirmed]`** `GradingService:132-135` interpolates student answer and question raw into the prompt (prompt injection). The non-JSON throw (`:148`) is caught (`:160-170`), logs the full AI response, and scores 0 with "Error during AI grading" — it does not propagate. Fix: robust JSON extraction, "needs review" instead of 0, delimit the answer, cap tokens.
- **M10 `[Confirmed]`** N+1 / no caching: `Quiz::$appends=['chunks']` (`Quiz.php:37`) and per-quiz loop in `getUserQuizzes`; `MasteryProgressService:104-185` runs 2 queries per chunk and 1 per module file; `DashboardController` and `MasteryController@data` re-run the service several times per request.
- **M11 `[Partly confirmed]`** `StudyBuddySession::$fillable` has `current_chunk` (`:15`) but the column is `current_chunk_index` (controller `:58` create is silently dropped). `StudyBuddyController@progress` (`:496-499`) is an empty stub; `CacheController` unrouted. (Draft deletion before grading is **stale**: grading runs before `$draft->delete()`.)
- **M12 `[Confirmed]`** `composer.json:19` `adaiasmagdiel/meta-ai-api: dev-main` from the author's own fork (mutable). `DeepSeekService:44-51` logs full response body and puts it in the exception message. `AIServiceProvider:16` always binds `FallbackAIService`. `laravel/jetstream` is required but appears unused (only in `bootstrap/cache`).
- **M13 `[Suspected]`** `GET /user` (`routes/web.php:~185`) may return the full `User` model; probably unused.
- **M14 `[Confirmed]`** `moduleForFile` returns `module_id => null` instead of 404.
- **M15 `[Confirmed]`** `FileChunkQuestion`: `$casts['questions']` has no column; `questionDrafts()` uses `file_chunk_question_id`, which `question_drafts` lacks (it has `quiz_id` only) → relation broken.
- **M16 `[Confirmed]`** `ProfileController@destroy` does not clean up the user's S3 objects, text files or chunks (orphans), has no throttle, and may not log out the web guard before invalidating the session `[Suspected]`.
- **M17 `[Confirmed]`** Frontend failures only `console.error`: `components/studybuddy/SessionList.tsx:35-38`, `pages/Mastery.tsx:79-88` — no user-facing error state.
- **M18 `[Confirmed]`** `Auth/AuthenticatedSessionController@login`/`logout` are unrouted dead methods; `login` bypasses `LoginRequest` throttling and returns 200 on failure — brute-force/enumeration surface if ever routed.

---

## LOW / informational

- Model/migration: `stored_pdf_file_path` accessor on PDF/DOCX/PPT/PPTX returns an S3 URL while the attribute is fillable — writing a model back could corrupt the path `[Suspected]`. `StudyBuddyAttempt.question_id` has no relation/FK. `User` has no relations to notes/drawings/quizzes.
- Integrity: `module_files.file_id` and the polymorphic `file_id/file_type` on `file_chunk_questions` have no FKs; `file_chunk_questions.user_id` is nullable `set null` → dangling rows silently ignored by mastery.
- `DashboardController:50-55` in-progress draft uses `->first()` with no `orderBy` (arbitrary pick); `:70` uses raw `orderByRaw('submitted_at IS NULL, …')` — driver support untested.
- `getQuizProgress` catch returns a `JsonResponse` from a helper expected to return an array (`QuizController.php:486`).
- `QuizAttempt.tsx` timer is client-side; server enforces with a 30s grace (`:529-532`). Document the asymmetry.
- `attempts/index.tsx:235` `dangerouslySetInnerHTML` on pagination `link.label` (server-generated; low risk, anti-pattern on `<Link>`).
- No `throttle` on `quiz.create`, `file.upload`, `studybuddy.upload`, `generate/questions` (throttle exists only on auth verification routes). Register/reset routes also unthrottled.
- `getQuizQuestions` has no ownership/attempt check — anyone with `link_id` + passcode gets the questions (intended sharing model; worse while C1 stands).
- Inconsistent auth middleware: `dashboard` routes use `auth`; the rest use `auth:sanctum`.
- `ModuleRequest::authorize()` returns true; no `app/Policies`. Ownership is checked inline (consistent but fragile).
- `QuestionDraftController@load` has a redundant `$request->has('quiz_id')` before `validate`.
- `any` used in `auth/login.tsx:54`, `FactoryAI.tsx`, `gemini.tsx`; Gemini key used client-side via `@google/genai` — check how it is passed `[Suspected]`. ~86 hardcoded URL strings vs 34 `route()` calls. No `@ts-ignore` found.
- `components/delete-user.tsx` is never imported, so users cannot reach the account-deletion backend route.
- Stray debug: `console.log` in `PDFReader.tsx:343` and `settings/profile.tsx:44,48,56`; commented-out `var_dump` in `StudyBuddyController.php:126,133`; commented-out `text_file_path` lines in `FileHandler.php:93,118,130,142,154`; stale commented routes and `ini_set` in `routes/web.php`.
- `.env.example` had 22 NUL bytes (already cleaned); `sqlite3` CLI absent — use `php artisan tinker`.
- Verified clean: no `dd()`/`dump()`/`print_r` in `app/` or `routes/`; no shell exec / eval / unserialize; raw SQL is static strings only; all `route('…')` names used in `resources/js` resolve to named routes (best-effort check). `Password`/`Profile`/`Register` controllers use explicit validation and minimal `$fillable`.
- Tests: ~12 real feature tests under `tests/Feature` plus `ExampleTest`; `tests/Unit` has only `ExampleTest`. None were run.

---

## Cleanup candidates (delete or wire up; confirm each before deleting)

- `resources/js/components/questions.tsx` (0-byte duplicate of `components/questions/questions.tsx`)
- `tests/Feature/TempTest2.php`, `TempTest3.php` (scratch tests, no assertions)
- `app/Http/Controllers/CacheController.php` (unrouted); `StudyBuddyController@chunkProgress` and `@progress` stub (unrouted/empty)
- `pages/GeminiDemo.tsx` and `/gen-ai/gemini/view` route (look like a demo)
- Dead user-key branch in `FallbackAIService`; `AuthenticatedSessionController@login`/`logout`
- Frontend files with no importer (verified by grep of imports and `Inertia::render` names): `components/appearance-dropdown.tsx`, `components/delete-user.tsx` (or wire into profile), `layouts/app/app-header-layout.tsx`, `layouts/auth/auth-card-layout.tsx`, `layouts/auth/auth-split-layout.tsx`, `components/ui/{alert,collapsible,icon,placeholder-pattern,toggle-group}.tsx`
- Unused npm deps (zero imports in `resources/js`): `pptxjs` (abandoned), `@react-pdf/renderer`, `mammoth`, `pptxgenjs`, `@google/generative-ai`; `@radix-ui/react-toggle-group` and `@radix-ui/react-collapsible` are used only by unused ui files.
- Misplaced in `dependencies` (belong in `devDependencies`): `concurrently`, `@types/react`, `typescript`, `vite`. Unusual linux-x64 `optionalDependencies` pins on a Windows dev box.
- `laravel/jetstream` (composer) appears unused.
- Not dead despite no import match: Inertia pages (resolved by `Inertia::render`), `app.tsx`, `ssr.tsx`. `quizgenerationprogress.tsx` was skipped (modified in working tree).

---

## Suggested fix order
1. **C1 + C6** — `$hidden` on `answer` (both question models) and `passcode` (`Quiz`); also closes the `getUserQuizzes` hash leak.
2. **C2, C3, C5, C4** — passcode/window checks, user-scoped hash lookups, chunk/file ownership, wire `module_id` → `ModuleFile`.
3. **H6, H8** — missing pages, DOCX table drift (verify with `migrate:status` first).
4. **H7, H9, M5** — login token behaviour, per-user complexity (needs a migration; flag as hard to reverse).
5. **H2, H3, H4, H5** — queue grading/generation, attempt race, converter, AI key handling.
6. **M1–M4, M6, M8, M11, M15** — small correctness fixes.
7. **M10, M12, M16–M18** and LOW items; then dead-code and dependency cleanup.
