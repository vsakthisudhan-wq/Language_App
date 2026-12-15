# Allons-y ! architecture and change log

Private French learning web app for one Grade 6 student in Ontario and one parent.
The original brief (Next.js + Neon + Vercel, phased plan) is the source of the roadmap below.

## 1. Overview

| Part | Choice | Why |
|---|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript strict, Tailwind 4 | One project for pages and server code |
| Database | PostgreSQL via Drizzle ORM. Neon when `DATABASE_URL` is set; PGlite (Postgres in WASM, a folder in `.data/`) otherwise | Same SQL everywhere; works before a Neon account exists |
| Login | Own small auth: scrypt password/PIN hashes (Node crypto), random session tokens stored as SHA-256 | One parent account; no third-party auth service needed |
| Tests | Vitest (unit + PGlite integration), Testing Library (components); Playwright + axe-core (end-to-end and accessibility, `e2e/`) | Fast, no external services; e2e uses a throwaway database |
| DEV hosting | DEV VM `sentinel-dev`, systemd `language-app.service` on 127.0.0.1:3000, HTTPS at https://frenchlearn.tail55542c.ts.net via the `frenchlearn` Tailscale node | Private to the family's Tailscale devices |
| Production (later) | Vercel + Neon `main` branch | Needs the user's approval and accounts |

### Folders
- `app/` routes. `app/actions.ts` = all server actions (forms, answer checks).
- `components/` UI (client components: `PracticeRunner`, `Flashcards`, `SpeakButton`, forms).
- `content/` starter lessons as typed data (`data.ts`), lookups in `index.ts`.
- `lib/auth/` accounts, sessions, PIN (`accounts.ts`, testable) and the cookie glue (`dal.ts`).
- `lib/db/` Drizzle schema and connection. `drizzle/` generated SQL migrations.
- `lib/learning/` answer checking, Leitner scheduling, exercises, progress and dashboard queries.
- `lib/family-data.ts` parent-only data: child profile, export (JSON/CSV), reset history, delete everything.
- `lib/validation/` zod schemas for every form/action input.
- `tests/` Vitest. `e2e/` Playwright (`playwright.config.ts`, server in `scripts/e2e-server.mjs`). `scripts/` migrate + VM deploy. `deploy/` systemd units.

## 2. Users, roles and security

- **First-run setup** (`/setup`) creates the only parent account plus the child's profile (first name
  only). It is closed once a parent exists (checked under a Postgres advisory lock, so two
  simultaneous setups can't both succeed).
- **Parent mode / child mode** is stored on the session row, not in the browser. "Start child mode"
  switches the session to child mode. Child mode can use the learning pages only; leaving it needs
  the parent PIN (`/unlock`).
- **Lockouts:** 5 wrong passwords lock login for 15 min; 5 wrong PINs lock PIN entry for that session
  for 15 min. Each attempt is claimed with one atomic `UPDATE ... RETURNING` before the hash is
  checked, so parallel guesses can't get past the limit. Unknown emails take the same time as wrong
  passwords.
- **Sessions:** 32-byte random token in an httpOnly, SameSite=Lax cookie (`la_session`), 30 days.
  `Secure` unless `COOKIE_SECURE=false` (only for HTTP inside Tailscale). Only the token's SHA-256
  is stored. Logout deletes the row.
- **Authorization:** `lib/auth/dal.ts` is the only code that reads the cookie. Pages call
  `requireSession()` / `requireParent()`; server actions get `childId` from the session, never from
  the request. Server actions also get Next.js's built-in Origin check (CSRF).
- **Grading on the server:** the client only gets prompts; `checkAnswerAction` rebuilds the exercise
  from its ID and checks the answer. Unknown or malformed IDs are refused.
- **Headers:** no `X-Powered-By`; `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: same-origin`,
  camera and location disabled, microphone allowed for this site only (`microphone=(self)`, for
  speaking practice). `robots: noindex`.
- **Privacy:** no email or other data for the child; no ads or social features.
  Listening audio uses the browser's built-in voice (nothing sent by the app).
- **Parent settings** (`/parent/settings`, Phase 6, choices made by the user 2026-12-14):
  - Child's name and time zone (Canadian zones only, checked on the server).
  - Change PIN (needs the password). Change password (needs the current one; signs out every other
    session, including the child's device). "Sign out other devices".
  - Every password re-check shares the login lockout (5 misses → 15 minutes, atomic claim), so
    settings can't be used to guess the password.
- **Data rights:**
  - Download: `/parent/export?format=json` (everything stored: parent email, child profile and
    settings, answers, Leitner progress, favourites, weekly tests and tries) and `?format=csv` (every
    answer, with a byte-order mark for Excel; cells starting with = + - @ are made plain text).
    Password/PIN hashes, lockout counters and sessions are never exported. Parent mode only, no-store.
  - "Clear learning history": password + typing RESET. Deletes the child's answers, progress,
    favourites, weekly tests and tries in one transaction; account, name and settings stay.
  - "Delete everything": password + typing DELETE. Deletes the parent row; everything else cascades.
    The cookie is cleared and the app returns to first-time setup.
  - Deletion is permanent in the app's database. Copies of the database folder made before deploys
    (`~/Language_App_backups/` on the VM) are not touched; delete them by hand if wanted.
- **Speaking and third-party processing** (Phase 5, decided by the user 2026-12-14):
  - Recording: the browser's MediaRecorder; the recording lives only in the page's memory, can be
    played back, and is thrown away on the next word or when leaving. Never uploaded or saved.
    The microphone is released after each recording, on errors and when leaving the page.
  - "Check my words" (speech recognition) is **off by default**; only the parent can turn it on
    (dashboard, with a notice). When on, the browser sends the voice to its maker's speech
    service: Google (Chrome on computers and Android), Apple (every browser on iPhone/iPad, Safari
    on Mac), Microsoft (Edge). Firefox has none. Their privacy terms apply.
  - Saved: only the child's self-rating and, if word checking is on, how many words were
    recognised ("heard 3 of 4 words"). Never audio or the recognised text. The server ignores word
    counts when the setting is off.
  - Speaking self-ratings are kept apart from written results: not in accuracy, revision lists,
    weak spots or weekly tests, and they don't move Leitner boxes. The dashboard shows them separately.
  - The microphone needs a secure page (HTTPS or localhost): see "Running it".

## 3. Data model (`lib/db/schema.ts`)

- `parents` (email, password_hash, pin_hash, failed_logins, locked_until)
- `auth_sessions` (id = sha256(token), parent_id, mode, pin_failures, pin_locked_until, expires_at)
- `children` (parent_id, display_name, time_zone default America/Toronto)
- `attempts` - every answer: item_key, topic_id, exercise_type, prompt, expected, given_answer,
  correct, error_kind, local_date (child's calendar date), created_at. Prompt/expected are copied so
  history survives content edits.
- `item_progress` - Leitner state per child and item: box, times_seen, times_correct, last_seen_at, due_at.
- `favourites` - child_id + item_key.
- `children.speech_recognition` - parent opt-in for "Check my words" (default false).
- `children.test_question_count` - questions per weekly test (parent setting, 5-40, default 20).
- `weekly_tests` (Phase 4) - child_id, week_start (Monday), covered_until (last local date
  included), questions (jsonb: each exercise as shown plus its answer key, explanation, skill
  category and, for reading, the passage). Written once, never updated. Unique on
  (child_id, week_start, covered_until).
- `test_attempts` - test_id, child_id, started_at, submitted_at (set once), score_halves, max_score,
  answers (jsonb: given, credit, error kind, expected). One row per try; retries add rows. At most
  one unfinished try per test (partial unique index).
All child tables cascade-delete with the parent ("Delete everything" in settings relies on this).

## 4. Learning logic

- **Answer checking** (`lib/learning/answers.ts`): ignores case, spaces, end punctuation and
  apostrophe style; "oe" = "œ". Accents count: a missing accent is *not* correct ("accent" hint).
  Other hints: missing or wrong article (le/la), one-letter typo (words of 4+ letters), wrong.
  English→French shows no hint (some notes name an accepted answer); listening exercises show the
  meaning only after checking, and the Play button's label doesn't contain the word.
  Word order is only used for sentences of 3+ word tiles. Alternative answers
  (Canadian variants, other gender) are listed per item.
- **Spaced repetition** (`leitner.ts`): boxes 1-5; right answer = up one box, wrong = box 1.
  Waits by box: 0, 1, 3, 7, 21 days. Box 5 = mastered. A right answer before the item is due again
  only updates the counters (repeating a topic in one evening can't "master" it).
- **Practice set** (`exercises.ts`): up to 10 items: due reviews first, then new items (words and
  sentences mixed), then the weakest. Types: English→French, listen-and-type, fill the blank,
  word order, missing letters (words), verb conjugation, quiz. "Review" mode = due items from all
  topics except reading questions (they need their passage; they are left out of due counts too).
- **Verbs** (Phase 3): each verb + person is one item (`verb:parler-3` = nous parlons) with its own
  Leitner box. The prompt shows "je / j'" so it doesn't give away elision; the answer is accepted
  with or without the pronoun (il / elle / on for the 3rd person, ils / elles for the plural).
- **Quizzes** (grammar lessons, reading passages): items `grammar:<lesson>-<q>` and
  `reading:<passage>-<q>`. Multiple choice is graded by exact match (no "close enough" for le/la or
  a/à); typed questions use the normal checker. The explanation is only sent with the result. The
  lesson and reading lists show the latest answer per question (from `attempts`).
- **Missing letters:** about a third of the letters are hidden, never the article; the pattern is
  derived from the exercise ID, so the server rebuilds the same prompt when checking.
- **Weekly tests** (`weekly.ts`, Phase 4):
  - Weeks run Monday-Sunday in the child's local dates. A test can be taken for this week (covering
    practice up to today) or last week. Only items practised that week (any answer or flashcard)
    are used, and at least 5 are needed.
  - Questions: up to the parent's count; skills take turns (vocabulary, listening, sentences, verbs,
    grammar, reading) and items missed that week come first. Reading questions carry their passage.
  - The questions and answer keys are saved when the test is made. Starting again later the same
    week, after the covered day moved on, makes a new saved version; old results never change.
  - The browser gets only what is shown (type, instruction, prompt, hint, tiles, choices, passage):
    no answer keys, explanations or item IDs (some IDs spell the French word). Exception: listening
    questions send their French text, because the browser's voice reads it. Answers in progress are
    kept in the browser per attempt (localStorage) and removed when handed in.
  - An unfinished try is always continued, even on a later day, before any new version is made.
  - Open book by design: the Words, Sentences and Practice pages stay usable during a test. For a
    Grade 6 learner at home this is acceptable; locking them would need a "test mode" (not planned).
    Handing in is graded on the server from the saved copy, once: `submitted_at` is set with
    `WHERE submitted_at IS NULL`, so a double click or second tab changes nothing.
  - Points: 1 right, ½ for an accent-only or article slip, 0 wrong or no answer.
  - Missed items (not reading) go back to box 1, due now, so they appear in Review.
  - Results: score, skill breakdown, every answer with correction and explanation, "try again"
    (new attempt, same questions) and "review my mistakes". History keeps every try. The chart shows
    the first try per week (retries come after seeing the corrections, so "best" would be about
    100%); the tables also show best and latest.
- **Weak spots** (Phase 5): the up to 10 items most often missed in written practice in the last
  14 days (not reading questions, not speaking), practised with the usual exercise types.
- **Dates:** `local_date` uses the child's time zone, so a late-evening answer counts for that day.

## 5. Content

`content/data.ts`: 6 topics (greetings, family, school, colours, food, weather), 72 words with
pronunciation hints, examples and notes; 30 everyday sentences with key words and a grammar note.
Canadian usage where it differs (chandail, brun, il vente, bienvenue, l'efface), France forms accepted.
Phase 3: `content/verbs.ts` (15 verbs: être, avoir, aller, faire, prendre, 6 regular -er, 2 -ir,
2 -re, present tense), `content/grammar.ts` (6 lessons: articles, subject pronouns, adjectives,
negation, questions, prepositions; 5 quiz questions each), `content/reading.ts` (4 original
passages, levels 1-2: text, dialogue, 2 stories, with vocabulary hints, translation and 4-5
questions). Canadian usage: dîner = lunch, déjeuner = breakfast, tuque, mitaines, soccer.
`tests/content.test.ts` and `tests/phase3-content.test.ts` check IDs, topics, blanks, NFC Unicode. **A French speaker should review
the content** (see open items).

## 6. Running it

- Local: `npm install`, `npm run db:migrate`, `npm run dev`.
- Checks: `npm run check` (lint, typecheck, tests, build).
- Browser tests: `npm run e2e` (builds, then Playwright on desktop Chrome and a phone size). The
  server (`scripts/e2e-server.mjs`) uses a new temporary PGlite folder and sets `DATABASE_URL` to
  empty, so it never reaches `.data/` or Neon even if `.env.local` names one. One-time:
  `npx playwright install chromium`. Not run on the VM.
- DEV VM: `bash scripts/deploy_vm.sh` on the VM (stops the app, installs, builds, migrates, starts it
  again even if a step fails).
- HTTPS address (since Phase 5): **https://frenchlearn.tail55542c.ts.net**, reachable only from the
  family's Tailscale devices. The app listens on 127.0.0.1:3000 only (`deploy/language-app.service`).
  A second Tailscale node, `frenchlearn` (`deploy/tailscale-frenchlearn.service`: userspace mode, own
  state in /var/lib/tailscale-frenchlearn, socket /run/tailscale-frenchlearn/tailscaled.sock, port
  41642), runs `tailscale serve` with a Tailscale HTTPS certificate in front of it. The VM's main
  Tailscale node (sentinel-dev, used by Sentinel) is not changed. MagicDNS and HTTPS certificates
  must be on for the tailnet (they are, checked 2026-12-14). The certificate puts the name
  frenchlearn.tail55542c.ts.net in public certificate logs (the name only; the site stays private).
  One-time setup on the VM:
  1. `sudo cp deploy/tailscale-frenchlearn.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now tailscale-frenchlearn`
  2. `sudo tailscale --socket=/run/tailscale-frenchlearn/tailscaled.sock up --hostname=frenchlearn`
     and the user opens the login link it prints to add the node to the tailnet (optionally turn off
     key expiry for it in the Tailscale admin console).
  3. `sudo tailscale --socket=/run/tailscale-frenchlearn/tailscaled.sock serve --bg --https=443 http://127.0.0.1:3000`
  4. Install the new `deploy/language-app.service`, set `COOKIE_SECURE=true` in `.env.local`, deploy.
  5. Check over HTTPS: log in and submit a form (Next.js checks the request origin for server actions).
- Neon: create a project with `dev` and `main` branches; put the `dev` connection string in the VM's
  `.env.local` as `DATABASE_URL`, then deploy (migrations run against Neon). Data already in the
  VM's PGlite is not copied automatically.

## 7. Decisions

- **Next.js Cache Components off.** Every page depends on the signed-in family; per-request rendering
  is simpler and avoids Suspense-boundary rules for every session read.
- **Own auth instead of a library.** One account, no OAuth; ~150 lines with tests. Revisit if more
  users or sign-in methods are needed.
- **PGlite fallback.** Lets the app run before Neon exists and makes database tests real Postgres.
- **Content in code, not the database.** Simple to review and version; the DB stores only IDs plus
  copied text in attempts.
- **Development on the PC, then deploy to the VM** (user's rule: sub-agent review before anything
  goes to the VM).

## 8. Roadmap (from the brief)

| Phase | What | Status |
|---|---|---|
| 0 | Repo, architecture, CLAUDE.md, tooling | Done 2026-12-12 |
| 1 | App, layouts, DB + migrations, parent login, child mode + PIN, dashboard | Done 2026-12-12 |
| 2 | Vocabulary (flashcards, search, favourites, audio), sentences, typed practice, saved history | Done 2026-12-12 (6 topics) |
| 3 | Verbs and grammar lessons, reading passages, writing exercises | Done 2026-12-12 (15 verbs, 6 lessons, 4 passages) |
| 4 | Weekly tests (from practised content, immutable snapshots, retries, charts) | Done 2026-12-14 |
| 5 | Targeted practice for weak topics, speaking practice (microphone, opt-in) | Done 2026-12-14 |
| 6 | Parent settings, data export and deletion, accessibility checks, Playwright e2e | Done 2026-12-14 |
| 7 | Production: Vercel + Neon main, after the user's approval | Next (needs the user's Neon/Vercel accounts) |

More content (16 topics, 4+ weeks) grows alongside phases 3-4.

## 9. Open items

- The user creates the Neon project and adds `DATABASE_URL` on the VM (Claude must not create accounts).
- Have a French speaker or teacher review `content/data.ts`, `verbs.ts`, `grammar.ts`, `reading.ts`.
- Weekly tests have no speaking questions (speaking is self-rated, so it isn't scored in tests).
- Weak spots rank by misses in 14 days, even if the item was answered right since.
- Free writing with corrections (short paragraphs) is not done: it needs a teacher or an AI checker.
  Writing practice today = English→French, dictation, missing letters, verb forms, typed quiz answers.
- Browser speech voices differ by device; iPhone/iPad have good French voices, some Windows PCs
  need a French voice installed.

## 10. Change log

- **2026-12-12** Phases 0-2. Next.js 16 app with own auth (setup, login, child mode + PIN, lockouts),
  Drizzle schema + first migration, PGlite/Neon connection, 6 topics of content, flashcards, word
  search, favourites, browser audio, practice (4 exercise types, accent keys, server grading),
  Leitner scheduling, child progress page, parent dashboard (7-day activity, topics, revision list,
  recent answers). Tests: answers, dates, Leitner, content, exercises, accounts, progress (PGlite),
  PracticeRunner component. DEV VM deploy script + systemd unit (Tailscale-only).
- **2026-12-12** Sub-agent review fixes (no high-severity findings; French content judged correct):
  atomic lockout counters (parallel guessing), no box promotion for early repeats, no en-fr hints,
  article-gender feedback, Play button label, no 2-tile word order, clearer "u" pronunciation hints
  (sa-LEW, ZHEW...), systemd unit never binds all interfaces, deploy script stops the app for the
  whole update. 75 tests.
- **2026-12-12** Phase 3. Verbs (list by group with ending tips, conjugation tables with audio per
  form, conjugation practice), grammar (6 lessons with tables, examples with audio and a quiz with
  explanations), reading (4 passages with full and slow audio, translation reveal, helpful words,
  comprehension questions, latest score per passage), missing-letters writing exercise, explanations
  after quiz answers, verbs/grammar/reading in navigation, home page, child progress and parent
  dashboard. No database change. Tests: 100 at first (verbs, quizzes, letters, review rules, latest answers,
  multiple-choice UI).
- **2026-12-12** Phase 3 sub-agent review fixes (no high-severity findings; all 90 conjugations
  judged correct; no answer leaks): « rendent visite à » instead of « visitent » for a person,
  « fin de semaine » instead of « week-end », questions lesson now lists inversion (its "three ways"),
  negation Q1 made multiple choice (plus / jamais were also valid), « d' » before a vowel in the de
  rule. Wrong verb endings are graded "wrong", not "one letter different" (`gradeAnswer`).
  "il / elle X" accepted. Multiple choice: the right answer is said in words (screen readers), focus
  goes to the answer group on each new question (a held Enter can't pick an answer), a failed check
  clears the pick. 103 tests. Re-review confirmed the fixes.
- **2026-12-14** Phase 4: weekly tests. Migration `0001_weekly_tests` (two new tables, one new
  column with a default; existing data untouched). Test pages (this week / last week, test runner,
  results with corrections and explanations, retry, history table, weekly score chart, skill bars),
  weekly test card on the child home page, weekly scores and question-count setting on the parent
  dashboard. Tests: week boundaries and time zone, test building, partial credit, one-time submit
  (including two at once), retries keep history, versions, privacy between children, TestRunner UI.
- **2026-12-14** Phase 4 sub-agent review fixes. High: test pages sent item IDs to the browser
  (e.g. `vocab:gr-merci` spells the answer); the browser now gets only shown fields. Medium: an
  unfinished try from an earlier day is continued (it was hidden when the day changed); chart and
  parent table use the first try per week; open-book use documented. Low: one unfinished try per
  test (index), category order seeded so short tests include every skill, "done today" message,
  results text only promises Review for non-reading questions, answers kept per attempt in
  localStorage, broken saved tile data ignored, network errors on hand-in caught, focus moves to
  each new question and to "Hand in". Re-review: guarded a rare race when opening a try, home card
  shows "done today". Accepted: answers of a try never handed in stay in that browser's storage.
  130 tests.
- **2026-12-14** Phase 5: speaking and weak spots. Speaking page per topic (listen, slow listen,
  record and play back on the device, self-rating, optional "Check my words" with recognised words
  highlighted and a pronunciation disclaimer; fallbacks for plain http, missing APIs, blocked or
  missing microphone and recognition errors). Parent opt-in switch with a privacy notice and
  speaking activity on the dashboard. "My weak spots" practice. Migration `0002_speech_setting`
  (one column, default off). HTTPS through a separate Tailscale node `frenchlearn`; the app now
  listens on 127.0.0.1 only. Sub-agent review fixes: the microphone is closed after a recorder error,
  a double tap, or leaving the page while the browser asks; speaking self-ratings kept out of written
  accuracy, revision lists and weekly tests; the server ignores word counts when the setting is off;
  number words match digits ("quatre" = "4"); notice names Google, Apple and Microsoft and says
  Firefox has none; Safari recording type, "didn't catch that" message, one recognition at a time,
  live region for results, "Needs more practice" wording. Re-review: no stale "didn't catch that"
  after moving on. Known: days with only speaking don't count as active days in the written stats;
  compound numbers (dix-sept) don't match digits. 152 tests.
- **2026-12-14** HTTPS switch-over done: the `frenchlearn` node was approved by the user, `tailscale
  serve` runs, the new `language-app.service` is installed (127.0.0.1 only), `COOKIE_SECURE=true`.
  Checked from the VM over the tailnet: valid Let's Encrypt certificate, login page 200, the server
  action origin check accepts the app's own origin and refuses others, old http address closed.
  Backups of the old unit and `.env.local` in `~/Language_App_backups/`.
- **2026-12-14** Phase 6. Parent settings page (name, time zone, PIN, password, sign out other
  devices), data download (JSON + CSV), "Clear learning history" and "Delete everything" (password +
  typed word), settings link on the dashboard, notice on setup after deletion. Login lockout logic
  moved into one shared password check (behaviour unchanged). Playwright + axe end-to-end test of the
  whole family flow on desktop and phone sizes, on a temporary database; every main page passes the
  automatic WCAG 2.1 AA checks after contrast fixes (green and amber buttons darker, grey hint and
  subtitle text darker). Sub-agent review fixes: the e2e server can't pick up a real `DATABASE_URL`
  from `.env.local`; "signed out N devices" no longer counts expired sessions; wording says the
  child's device is signed out too; errors aren't announced twice by screen readers (re-review
  confirmed all four). No database
  change. 164 unit tests + 2 e2e runs. Not covered by e2e: changing the password, a successful PIN
  change (unit-tested), and interactive states of the speaking and weekly-test screens (axe checks
  the pages as loaded).
