# Allons-y ! (Language_App) - instructions for Claude

A private French learning web app for one Grade 6 student (Ontario) and one parent.
Repo: github.com/vsakthisudhan-wq/Language_App. System reference and change log: `docs/ARCHITECTURE.md`.
Next.js framework notes (version 16 differs from older Next.js): @AGENTS.md

## Separate from Sentinel
This repo has nothing to do with Sentinel (AI-IBKR). Never edit, commit or deploy one from the other's
folder. Paths:
- PC: `C:\Users\14382\PycharmProjects\Language_App`
- DEV VM: `/home/ubuntu/Language_App` (service `language-app.service` on 127.0.0.1:3000, served at https://frenchlearn.tail55542c.ts.net through the `frenchlearn` Tailscale node)
- Sentinel lives in `AI-IBKR_V2.0` / `sentinel_dev` / `sentinel_prod`: don't touch them from here.

## Rules
1. Simplest change that fully fixes the problem; reuse what exists. Tell the user before a change grows.
2. Tests for every change (Vitest in `tests/`), then the full check:
   `npm run check` (lint, typecheck, tests, production build). All must pass. Report results honestly.
3. A sub-agent reviews every code change **before it goes to the VM**. Fix what holds up, re-test.
4. Record every change, dated, in `docs/ARCHITECTURE.md` (change log + roadmap status), same commit.
5. Deploy to the DEV VM only with `scripts/deploy_vm.sh` (pull, install, build, migrate, restart).
   Never edit files on the VM by hand.
6. Ask the user before: creating accounts or paid resources, a production (Vercel / Neon) deploy,
   deleting data, or sending a child's data to any third-party service (AI, speech).
7. Never commit secrets (`.env*`, connection strings). `.env.example` holds placeholders only.

## Product rules (from the brief)
- The child never needs an email; only a first name/nickname is stored. No ads, no social features,
  no public leaderboards, no voice recordings stored.
- Answers are graded on the server (`lib/learning/`), deterministically. Accents matter.
- Content lives in `content/` as data, never inside UI components; history copies prompt/answer text
  so later content edits don't change past results.
- Every family-data query takes the childId from the session (`lib/auth/dal.ts`), never from input.

## Commands
- `npm run dev` (local, uses PGlite in `.data/` when `DATABASE_URL` is unset)
- `npm run db:generate` after editing `lib/db/schema.ts`; `npm run db:migrate` to apply
- `npm test`, `npm run check`; `npm run e2e` (Playwright + axe on a fresh temporary database; PC only, needs `npx playwright install chromium` once)
- Node 24 LTS. On the PC it's a portable copy: `C:\Users\14382\tools\node-v24.24.0-win-x64`
  (add it to PATH first). On the VM: `/home/ubuntu/tools/node/bin`.
