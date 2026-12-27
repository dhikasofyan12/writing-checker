# Writing Checker

Writing Checker is a full-stack writing productivity application built with React, Vite, Express, Prisma ORM, and PostgreSQL 18. It helps writers check grammar, spelling, punctuation, typography, sentence clarity, structure, and writing tone while persisting drafts, documents, check history, insights, and user preferences.

## Features

- Distraction-free three-region desktop workspace (collapsible sidebar, centered writing sheet, and progressive analysis panel) with responsive tablet and mobile layouts.
- Bilingual interface in Indonesian (default) and English, switchable from the topbar or Settings.
- Light (warm paper) and dark (ink) themes with verified WCAG AA color contrast and keyboard shortcuts (`Ctrl/Cmd + S` to save, `Ctrl/Cmd + Enter` to check, `Escape` to close dialogs).
- Modular writing analysis backend (`local-rules-v1` offline rule engine for Indonesian EYD and English, plus optional `languagetool-v2` public grammar API), structured so external AI adapters can be added later without changing controllers or frontend components.
- Suggestion management with safe offset verification, one-click apply, dismiss, undo apply, and full corrected text view.
- PostgreSQL persistence via Prisma for users, workspace sessions, documents, check results, suggestions, writing insights, and settings.
- Resilient local draft backup so unsaved text is preserved even when the backend or database is unavailable.

## Technology Stack

- **Frontend:** React 18, Vite 6, React Router 7, Lucide React, CSS custom properties
- **Backend:** Node.js, Express 4, Zod validation, Helmet, CORS, Express Rate Limit, built-in `crypto` (`scrypt` password hashing and HMAC-SHA256 JWT)
- **Database:** PostgreSQL 18, Prisma ORM 6

## Architecture

```text
writing-checker/
├── index.html
├── package.json              # Frontend scripts, lint, and server test runner
├── vite.config.js            # Vite config with /api proxy to Express (:4000)
├── scripts/
│   └── check-lint.mjs        # Static syntax and copy hygiene checks
├── src/                      # React + Vite frontend
│   ├── components/           # AppShell, Sidebar, Topbar, WritingEditor, AnalysisPanel, etc.
│   ├── context/              # WorkspaceContext (auth session, i18n, theme, metadata)
│   ├── hooks/                # useDocumentEditor (autosave, undo, stale guard)
│   ├── i18n/                 # Indonesian and English translations
│   ├── pages/                # Workspace, Documents, History, Insights, Settings
│   ├── services/             # apiClient.js (Fetch wrapper with auth & timeout)
│   └── styles/               # tokens.css and index.css
└── server/                   # Express + Prisma backend
    ├── prisma/
    │   ├── schema.prisma     # User, Document, CheckResult, Suggestion, UserSettings
    │   └── seed.js           # Development seed script
    ├── src/
    │   ├── config/           # Environment configuration
    │   ├── controllers/      # Route handlers
    │   ├── db/               # Prisma client and health check
    │   ├── middleware/       # Auth guard and centralized error handler
    │   ├── routes/           # Modular REST API router
    │   ├── services/analysis/# Modular analyzer registry & implementations
    │   ├── utils/            # AppError and scrypt/JWT utilities
    │   └── validators/       # Zod request schemas
    ├── tests/                # Node test suite for analyzers and HTTP API
    ├── .env.example
    └── package.json
```

## Prerequisites

- Node.js 20.19+ (tested on Node.js 24.x)
- npm 10+
- PostgreSQL 18

## PostgreSQL 18 Setup on Windows

1. Ensure the PostgreSQL 18 service is running (open Services or run an elevated PowerShell check for `postgresql-x64-18`).
2. Create the application database using `psql`:

```powershell
psql -U postgres -h localhost -p 5432 -c "CREATE DATABASE writing_checker;"
```

3. If you prefer a dedicated database role, create one and grant privileges on `writing_checker`.

## Environment Variable Setup

Copy the example environment files and replace placeholders with your local values. Never commit `.env` or `server/.env`.

```powershell
Copy-Item .env.example .env
Copy-Item server\.env.example server\.env
```

Edit `server\.env`:

```env
PORT=4000
DATABASE_URL="postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/writing_checker?schema=public"
JWT_SECRET="replace-with-a-random-string-at-least-32-characters-long"
CLIENT_ORIGIN="http://127.0.0.1:5173,http://localhost:5173"
LANGUAGETOOL_ENABLED=true
LANGUAGETOOL_BASE_URL="https://api.languagetool.org/v2"
ANALYSIS_TIMEOUT_MS=15000
```

## Installation, Prisma Migration, and Seed

```powershell
npm install
npm --prefix server install
npm --prefix server run prisma:generate
npm --prefix server run prisma:migrate -- --name init
npm --prefix server run prisma:seed
```

The seed script creates a local development demo account with sample Indonesian and English drafts. Seeding is blocked when `NODE_ENV=production`, and the demo login button is only included in Vite development builds. Never enable or distribute the demo account in a production environment.

## Startup Commands

Open two PowerShell terminals in the project root:

**Terminal 1 (Backend API on port 4000):**

```powershell
npm run dev:server
```

**Terminal 2 (Frontend Vite dev server on port 5173):**

```powershell
npm run dev
```

Open `http://127.0.0.1:5173` in your browser. Vite proxies all `/api/*` requests to `http://127.0.0.1:4000`.

## Available Scripts

Root scripts (`package.json`):

- `npm run dev`: Start Vite frontend dev server
- `npm run dev:server`: Start Express backend with `--watch`
- `npm run build`: Build production frontend bundle to `dist/`
- `npm run preview`: Preview production frontend bundle
- `npm run lint`: Run syntax and UI copy checks across frontend and backend
- `npm test`: Run backend unit and HTTP API tests (`node --test`)

Server scripts (`server/package.json`):

- `npm --prefix server run dev`: Start Express dev server
- `npm --prefix server run start`: Start Express production server
- `npm --prefix server run prisma:generate`: Generate Prisma Client
- `npm --prefix server run prisma:migrate`: Run development database migrations
- `npm --prefix server run prisma:deploy`: Apply migrations in production
- `npm --prefix server run prisma:seed`: Seed initial demo data
- `npm --prefix server run prisma:cleanup-guests`: Explicitly remove guest accounts older than the configured retention period. In PowerShell, set `$env:ALLOW_GUEST_CLEANUP='true'` and optionally `$env:GUEST_RETENTION_DAYS='30'` first. This command is opt-in and deletes related data through the existing cascade relations.
- `npm --prefix server test`: Run server tests

## API Documentation

Base URL (proxied in dev): `/api`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server and PostgreSQL health check |
| `GET` | `/api/models` | Public | Lists active writing analysis engines |
| `GET` | `/api/languages` | Public | Lists available checking languages |
| `POST` | `/api/auth/workspace` | Public | Creates an isolated local workspace session token |
| `POST` | `/api/auth/register` | Public | Registers a user account (`email`, `password`, `name`) |
| `POST` | `/api/auth/login` | Public | Signs in with email and password |
| `POST` | `/api/auth/demo` | Development only | Signs in to the seeded local demo account; disabled in production |
| `GET` | `/api/auth/me` | Bearer | Returns authenticated user and settings |
| `GET` | `/api/documents` | Bearer | Lists owned documents (`?q=`, `?page=`, `?limit=`) |
| `POST` | `/api/documents` | Bearer | Creates a document |
| `GET` | `/api/documents/:id` | Bearer | Gets a document with recent check results |
| `PATCH` | `/api/documents/:id` | Bearer | Updates a document |
| `DELETE` | `/api/documents/:id` | Bearer | Deletes a document |
| `POST` | `/api/check` | Optional | Runs analysis; persists result when authenticated |
| `PATCH` | `/api/suggestions/:id` | Bearer | Updates suggestion status (`open`, `applied`, `dismissed`) |
| `GET` | `/api/history` | Bearer | Lists paginated check history |
| `DELETE` | `/api/history/:id` | Bearer | Deletes a check history entry |
| `GET` | `/api/analytics` | Bearer | Computes real score and category insights |
| `GET` | `/api/settings` | Bearer | Gets user settings |
| `PATCH` | `/api/settings` | Bearer | Updates user settings |

## Deployment Notes

- Build the frontend with `npm run build` and serve `dist/` via your static host or reverse proxy.
- Deploy `server/` to a Node.js host with PostgreSQL 18, set `NODE_ENV=production`, `DATABASE_URL`, a strong `JWT_SECRET`, and `CLIENT_ORIGIN` matching your frontend origin.
- Configure `HOST` when needed; production defaults to `0.0.0.0` for container and reverse-proxy hosting, while development defaults to loopback.
- Set `JWT_SECRET` to at least 32 bytes of high-entropy random data. Startup fails if production configuration is missing or too short.
- Guest account cleanup is never automatic. Run the cleanup command only after reviewing the retention setting and with `ALLOW_GUEST_CLEANUP=true` explicitly set.
- Run `npm --prefix server run prisma:deploy` during release.

## Troubleshooting

- **Database unavailable banner in UI:** Verify PostgreSQL 18 is running, the `writing_checker` database exists, and `server/.env` has the correct `DATABASE_URL`, then run `npm --prefix server run prisma:migrate`.
- **Port 4000 or 5173 already in use:** Change `PORT` in `server/.env` and update `vite.config.js` proxy target accordingly.
- **LanguageTool rate limit (HTTP 429):** Switch the analyzer selector in the editor toolbar to `Editorial Rules (Offline)` (`local-rules-v1`).

## Contributing

1. Fork the repository and create a feature branch.
2. Keep changes modular and run `npm run lint`, `npm test`, and `npm run build` before opening a pull request.
