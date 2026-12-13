# Allons-y ! architecture and change log

Private French learning web app for one Grade 6 student in Ontario and one parent.
The original brief (Next.js + Neon + Vercel, phased plan) is the source of the roadmap below.

## 1. Overview

| Part | Choice | Why |
|---|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript strict, Tailwind 4 | One project for pages and server code |
| Database | PostgreSQL via Drizzle ORM. Neon when `DATABASE_URL` is set; PGlite (Postgres in WASM, a folder in `.data/`) otherwise | Same SQL everywhere; works before a Neon account exists |
| Login | Own small auth: scrypt password/PIN hashes (Node crypto), random session tokens stored as SHA-256 | One parent account; no third-party auth service needed |
| Tests | Vitest (unit + PGlite integration), Testing Library (components) | Fast, no external services |
| DEV hosting | DEV VM `sentinel-dev`, systemd `language-app.service`, port 3000 on the Tailscale IP only | Private to the family's Tailscale devices |
| Production (later) | Vercel + Neon `main` branch | Needs the user's approval and accounts |

### Folders
- `app/` routes. `app/actions.ts` = all server actions (forms, answer checks).
- `components/` UI (client components: `PracticeRunner`, `Flashcards`, `SpeakButton`, forms).
- `content/` starter lessons as typed data (`data.ts`), lookups in `index.ts`.
- `lib/auth/` accounts, sessions, PIN (`accounts.ts`, testable) and the cookie glue (`dal.ts`).
- `lib/db/` Drizzle schema and connection. `drizzle/` generated SQL migrations.
- `lib/learning/` answer checking, Leitner scheduling, exercises, progress and dashboard queries.
- `lib/validation/` zod schemas for every form/action input.
- `tests/` Vitest. `scripts/` migrate + VM deploy. `deploy/` systemd unit.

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
  camera/mic/location disabled. `robots: noindex`.
- **Privacy:** no email or other data for the child; no ads, social features or recordings.
  Audio uses the browser's built-in voice (nothing sent by the app).

## 3. Data model (`lib/db/schema.ts`)

- `parents` (email, password_hash, pin_hash, failed_logins, locked_until)
- `auth_sessions` (id = sha256(token), parent_id, mode, pin_failures, pin_locked_until, expires_at)
- `children` (parent_id, display_name, time_zone default America/Toronto)
- `attempts` - every answer: item_key, topic_id, exercise_type, prompt, expected, given_answer,
  correct, error_kind, local_date (child's calendar date), created_at. Prompt/expected are copied so
  history survives content edits.
- `item_progress` - Leitner state per child and item: box, times_seen, times_correct, last_seen_at, due_at.
- `favourites` - child_id + item_key.
All child tables cascade-delete with the parent (needed later for "delete our data").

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
- DEV VM: `bash scripts/deploy_vm.sh` on the VM (stops the app, installs, builds, migrates, starts it
  again even if a step fails). App at `http://<VM Tailscale IP>:3000`. The service refuses to start
  until Tailscale has an IP, so it never listens on the public interface.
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
| 4 | Weekly tests (from practised content, immutable snapshots, retries, charts) | Next |
| 5 | Targeted practice for weak topics, speaking practice (microphone, opt-in) | Planned |
| 6 | Parent settings, data export and deletion, accessibility checks, Playwright e2e | Planned |
| 7 | Production: Vercel + Neon main, after the user's approval | Planned |

More content (16 topics, 4+ weeks) grows alongside phases 3-4.

## 9. Open items

- The user creates the Neon project and adds `DATABASE_URL` on the VM (Claude must not create accounts).
- Have a French speaker or teacher review `content/data.ts`, `verbs.ts`, `grammar.ts`, `reading.ts`.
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
