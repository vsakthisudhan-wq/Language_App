# Allons-y ! 🍁

A private French learning web app for a Grade 6 student, with a parent dashboard.

- Words with audio, flashcards, search and favourites
- Everyday sentences with grammar tips
- Typed practice (English → French, listening, fill the blank, word order) with an accent keyboard
- Spaced repetition and a parent dashboard
- Child mode: the child learns on the parent's device; a PIN protects the parent area

## Run it locally

Requires Node.js 24 LTS.

```bash
npm install
cp .env.example .env.local   # leave DATABASE_URL empty to use a local database
npm run db:migrate
npm run dev                  # http://localhost:3000, first visit opens the setup page
```

Use `COOKIE_SECURE=false` in `.env.local` if you open it over plain HTTP from another device.

## Checks

```bash
npm run check   # lint, type check, tests, production build
```

See `docs/ARCHITECTURE.md` for the design, security model, roadmap and change log.
