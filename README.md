<div align="center">

# FinPilot AI

### Intelligent Personal Finance Controller

**Turn your money data into smarter financial decisions.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-ready-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

</div>

---

## Overview

FinPilot AI is a full-stack personal finance platform that goes beyond expense tracking. It ingests your transactions and turns them into a **financial health score**, **category analytics**, **budget tracking**, **anomaly alerts**, a **transparent cash-flow forecast**, and a **conversational AI assistant** that answers questions using your actual numbers.

Every figure in the product is computed deterministically on the server. The AI layer explains those numbers — it never invents them.

**Demo credentials:** `demo@finpilot.ai` / `demo1234`

---

## Problem statement

Most people have plenty of financial *data* and almost no financial *insight*.

Bank statements and traditional expense trackers answer "what did I spend?" but leave the questions that actually change behaviour unanswered:

- Why did my expenses go up this month, and which categories drove it?
- Am I actually on track, or just not overdrawn yet?
- Where is the realistic room to cut, without touching essentials?
- What will my balance look like in 30 days?
- Was that ₹8,000 restaurant charge normal for me?

Answering these requires cross-referencing months of transactions against budgets and personal baselines — work that a spreadsheet makes tedious and that generic AI chatbots cannot do at all, because they have no access to your data.

## Solution

FinPilot AI closes that gap with a two-layer design:

**1. A deterministic financial engine.** Every number — savings rate, category deltas, budget progress, health score, anomaly multiples, forecast projections — is computed in the backend from real database rows using auditable arithmetic. No estimates, no black boxes.

**2. A grounded AI layer.** The assistant receives a compact, factual snapshot of the authenticated user's finances and is instructed to answer *only* from that data. It explains and prioritizes; it never produces the figures. If no AI key is configured, a deterministic composer answers from the same computed numbers, so the feature is never dead.

The result: answers that are specific to you, traceable to your data, and safe to act on.

---

## Features

### Financial intelligence

- **Financial health score (0–100)** — five weighted factors (savings rate, budget adherence, expense stability, income/expense ratio, emergency buffer), each with its own sub-score and plain-language explanation, plus ranked recommendations.
- **AI insights** — automatically generated observations across spending, savings, budget and positive-trend categories, each with an icon, severity, explanation and recommendation.
- **Anomaly detection** — flags transactions ≥ 2.5× a category's baseline, computed *leave-one-out* so an outlier cannot inflate the average it is compared against.
- **Cash-flow forecast** — 7/30/90-day linear projection of average daily net flow with a ±1σ volatility band and an explicit confidence label. Clearly presented as a statistical estimate, not a prediction guarantee.

### Money management

- **Transactions** — full CRUD with search, type/category/date filtering, sortable columns and pagination. Ten categories, five payment methods.
- **AI auto-categorization** — suggests a category from the description as you type (rules-first, LLM refinement when configured). The suggestion is always user-confirmable, never silently applied.
- **Budgets** — per-category monthly limits with live progress, an "approaching" warning at 80% and an "exceeded" state showing the exact overspend.
- **Analytics** — spending-by-category donut, income-vs-expense bars, monthly spending and savings-trend lines, and a ranked category list, over 7d / 30d / 3m / 6m / 1y / custom ranges.

### Experience

- **Ask My Money** — conversational assistant with persisted history, typing animation, suggested questions, rate-limit handling and a one-click clear.
- **Draggable dashboard** — reorder, hide/show, resize (1× / 2× span) and reset widgets in Edit mode; the arrangement is persisted per user.
- **Dark-first premium UI** — glassmorphism, subtle gradients, animated counters, page transitions, loading skeletons and toasts. Optional light mode.
- **Fully responsive** — purpose-built mobile layouts (drawer navigation, stacked cards, scrollable tables), not a shrunken desktop view.
- **Accessible motion** — every animation respects `prefers-reduced-motion`.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix), Framer Motion, Recharts, React Router, dnd-kit, Lucide |
| Backend | Node.js, Express, TypeScript, REST |
| Database | PostgreSQL (SQLite by default for zero-setup), Prisma ORM |
| Auth | JWT (`jsonwebtoken`) + bcrypt password hashing (`bcryptjs`) |
| Validation | Zod (every request body and query string) |
| Security | Helmet, CORS allowlist, `express-rate-limit` on AI routes |
| AI | Any OpenAI-compatible Chat Completions provider, via environment variables |

---

## Architecture

```
┌──────────────────────────── CLIENT (Vite · React · TS) ────────────────────────────┐
│  pages/         Landing · Login · Register · Dashboard · Transactions · Analytics  │
│                 Budgets · Insights · Forecast · AskMyMoney · Profile · Settings    │
│  components/    ui (shadcn) · shared · charts · dashboard · layout · transactions  │
│  context/       AuthContext · ThemeContext · ToastContext                          │
│  hooks/         useAsync (abortable fetch) · useMediaQuery                         │
│  lib/api.ts     single typed API client — attaches JWT, unwraps + normalizes errors│
└───────────────────────────────────────┬───────────────────────────────────────────┘
                                        │  REST /api  (Bearer JWT)
┌───────────────────────────────────────▼───────────────────────────────────────────┐
│                        SERVER (Express · TypeScript)                              │
│  middleware/    requireAuth (JWT) · aiRateLimit · error handler                    │
│  routes/        auth · transactions · dashboard · analytics · budgets · insights   │
│                 forecast · ai · categories · account                               │
│  services/      DETERMINISTIC FINANCE ENGINE — every number originates here        │
│                 finance · analytics · budget · health · forecast · anomaly ·        │
│                 insights · transaction · dashboard · account · auth                │
│  ai/            ai.provider (OpenAI-compatible) · chat (grounded context +          │
│                 deterministic fallback) · categorize (rules + LLM refinement)       │
│  utils/         money (round2/mean/stddev/dates) · validation (Zod) · jwt ·         │
│                 password · httpError · categories · dashboard                       │
└───────────────────────────────────────┬───────────────────────────────────────────┘
                                        │  Prisma Client
┌───────────────────────────────────────▼───────────────────────────────────────────┐
│  DATABASE — User · Category · Transaction · Budget · AIInsight · ChatMessage ·     │
│             DashboardPreference          (every query scoped by userId)            │
└───────────────────────────────────────────────────────────────────────────────────┘
```

**Key architectural decision — separation of calculation from explanation.** The `services/` layer owns all arithmetic. The `ai/` layer consumes its output as read-only context. This makes financial figures reproducible and testable, keeps the AI from hallucinating numbers, and means the app degrades gracefully to a fully deterministic mode when no AI key is present.

---

## Installation

**Prerequisites:** Node.js 18.18+ and npm. PostgreSQL is optional (see below).

```bash
# 1. Install dependencies for both workspaces
npm install

# 2. Create the database, generate the Prisma client and seed demo data
npm run setup

# 3. Start backend + frontend together
npm run dev
```

Frontend → **http://localhost:5173**  ·  Backend → **http://localhost:4000**

Sign in with `demo@finpilot.ai` / `demo1234`, or use the **Try demo account** button on the login page.

> `npm install` runs `scripts/ensure-env.mjs`, which creates a working `server/.env` (SQLite + a random `JWT_SECRET`) if one does not exist — so the first run needs no manual configuration.

### Running the two servers separately

```bash
npm run dev:server     # Express API on :4000 (tsx watch)
npm run dev:client     # Vite dev server on :5173
```

The Vite dev server proxies `/api` to `:4000`, so no CORS configuration is needed in development.

### Production build

```bash
npm run build          # compiles server (tsc) then client (vite build)
npm start              # serves the compiled API
npm run typecheck      # type-checks both workspaces
```

---

## Environment variables

Copy `server/.env.example` → `server/.env`. Placeholders are documented in that file.

| Variable | Purpose | Default |
|---|---|---|
| `NODE_ENV` | Runtime mode | `development` |
| `PORT` | API port | `4000` |
| `CLIENT_ORIGIN` | Comma-separated CORS allowlist | `http://localhost:5173` |
| `DATABASE_URL` | Prisma connection string | `file:./dev.db` (SQLite) |
| `JWT_SECRET` | Token signing secret — **change in production** | auto-generated on first install |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `BCRYPT_ROUNDS` | Password hashing cost | `10` |
| `AI_API_KEY` | LLM key. Empty ⇒ deterministic fallback mode | *(empty)* |
| `AI_BASE_URL` | OpenAI-compatible endpoint | `https://api.openai.com/v1` |
| `AI_MODEL` | Model name | `gpt-4o-mini` |
| `AI_TIMEOUT_MS` | Provider timeout | `20000` |
| `AI_RATE_LIMIT_PER_MIN` | AI requests per user per minute | `15` |

The client reads only `VITE_API_URL` (see `client/.env.example`) and defaults to the dev proxy. **No secret or API key is ever exposed to the frontend.**

---

## Database setup

FinPilot ships **dual-mode** so it runs with zero infrastructure but matches a Postgres-based brief in one command.

### SQLite (default — no setup)

```bash
npm run setup          # generate + push schema + seed
```

### PostgreSQL

```bash
docker compose up -d           # starts Postgres on :5432 (compose file included)
npm run db:use:postgres        # switches the Prisma provider
# uncomment the postgresql:// DATABASE_URL in server/.env
npm run db:setup               # generate + push + seed
```

Switch back any time with `npm run db:use:sqlite`.

### Commands

```bash
npm run db:setup -w server          # generate + push schema + seed
npm run seed -w server              # re-seed demo data (idempotent)
npm run db:push -w server           # push schema without migrations
npm run migrate -w server           # create a migration (prisma migrate dev)
npm run migrate:deploy -w server    # apply migrations in production
npm run db:studio -w server         # browse data in Prisma Studio
```

The schema avoids native enums and uses validated string unions instead, so the identical schema file works on both SQLite and PostgreSQL.

---

## AI configuration

FinPilot works in two modes, and the UI always tells you which one is active.

**Fallback mode (default, no key).** `fallbackAnswer()` pattern-matches the question against core financial intents and composes a reply from the **real computed numbers** — expense deltas, top categories, discretionary totals, savings rate, health score. Answers are specific and correct; they are simply template-composed rather than LLM-phrased, and are labelled *"Computed directly from your data."*

**AI mode.** Set `AI_API_KEY` (and optionally `AI_BASE_URL` / `AI_MODEL`) to enable an LLM. Any OpenAI-compatible provider works — OpenAI, Groq, OpenRouter, Together, or a local Ollama / LM Studio server.

```bash
AI_API_KEY=sk-...
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

### How the AI actually works

1. `buildFinancialContext(userId)` runs the deterministic services in parallel — summary, category deltas, budgets, anomalies, health score, current-month expenses — all scoped to the authenticated user.
2. Those results are serialized into a compact factual snapshot (balance, this vs. last month, top categories with percentages, biggest increases, budget statuses, unusual transactions, health score).
3. That snapshot is sent as a system prompt instructing the model to answer **only** from the provided data, never to invent figures, and to say so plainly when the data is insufficient. The last 8 turns are included for continuity.
4. Requests are time-bounded by `AbortController` and rate-limited per user. **Any** failure — no key, HTTP error, timeout, empty response — is caught and transparently answered by the deterministic fallback, with `usedFallback: true` surfaced to the UI.

The API key lives only in server-side config and is never sent to the browser. Auto-categorization follows the same pattern: deterministic keyword rules run first, an LLM refines only when configured, and the result is always validated against the ten known categories before being offered as a *suggestion* the user can override.

---

## API reference

All routes are prefixed `/api`. Every route except `register`, `login`, `demo` and `health` requires `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Create account → token |
| `POST` | `/auth/login` | Authenticate → token |
| `POST` | `/auth/demo` | Sign in to the seeded demo account |
| `POST` | `/auth/logout` | Invalidate client session |
| `GET` | `/auth/me` | Current user + AI availability |
| `GET` | `/dashboard` | Summary, health, budgets, insights, layout |
| `GET` `POST` | `/transactions` | List (filter/sort/paginate) · create |
| `PUT` `DELETE` | `/transactions/:id` | Update · delete |
| `GET` | `/analytics` | Charts for a date range |
| `GET` `POST` | `/budgets` | List progress · create/update |
| `DELETE` | `/budgets/:id` | Remove a budget |
| `GET` | `/insights` | Generated insights |
| `GET` | `/insights/anomalies` | Unusual transactions |
| `GET` | `/insights/health` | Financial health score |
| `GET` | `/forecast?horizon=7\|30\|90` | Cash-flow projection |
| `POST` | `/ai/chat` | Ask a grounded question *(rate-limited)* |
| `GET` `DELETE` | `/ai/chat/history` · `/ai/chat` | History · clear |
| `POST` | `/ai/categorize` | Category suggestion *(rate-limited)* |
| `GET` | `/categories` | The ten system categories |
| `PUT` | `/account/profile` · `/account/settings` | Update profile · preferences |
| `GET` `PUT` `POST` | `/account/preferences/dashboard[/reset]` | Widget layout |

---

## Security

- **Password hashing** — bcrypt with a configurable cost factor; hashes are never returned by any endpoint.
- **JWT authentication** — signed tokens with expiry; `requireAuth` middleware resolves `req.userId` and is mounted on every protected router.
- **Per-user data isolation** — every Prisma query is scoped by `userId`. Mutations verify ownership by `findFirst({ id, userId })` before writing, so an authenticated user cannot read or modify another user's transactions, budgets, insights, layout or chat history even with a valid token and a guessed ID.
- **Input validation** — Zod schemas parse every request body and query string. Client input is never trusted.
- **Rate limiting** — per-user limiter on both AI endpoints, returning a structured `429`.
- **Hardening** — Helmet security headers, CORS origin allowlist, `x-powered-by` disabled, `trust proxy` for correct client IPs.
- **Secret management** — all secrets come from environment variables; `.env` is git-ignored and only `.env.example` placeholders are committed.
- **Error handling** — a central error middleware returns structured, non-leaking messages and never exposes stack traces in production.

---

## Verification performed

The deterministic finance engine was verified by porting each pure function into a standalone Node harness and asserting against hand-computed expected values — **63 assertions, all passing**, covering:

- `money.ts` helpers — floating-point-safe rounding, sample standard deviation, percentage change (including division-by-zero), month boundaries and leap years
- Savings rate, transaction summarization, category breakdown merging and percentage distribution
- The full five-factor health score across a healthy and a strained scenario, including grade thresholds
- Forecast projections, ±1σ band widening as √t, and confidence tiers
- Anomaly leave-one-out baselines, the 2.5× threshold and the minimum-history guard
- Budget progress and every `ok` / `approaching` / `exceeded` boundary transition

A cross-file consistency audit additionally verified that all client API calls resolve to mounted server routes with matching methods and query contracts, that DTOs agree field-by-field across the stack, and that every imported symbol and component prop exists. One real bug was found and fixed: the dashboard layout endpoints return a `{ layout }` envelope that the client had typed as a bare array, which would have crashed the dashboard on save/reset.

> **Note on runtime testing.** This project was authored in a sandbox without network access to the npm registry, so `npm install`, `npm run build` and a live end-to-end run could not be executed here. The logic above is verified by direct computation and static audit rather than by a live server session — please run `npm install && npm run setup && npm run dev` to exercise the full stack. No functionality is mocked or stubbed: every endpoint, calculation and UI action is fully implemented.

---

## Demo data

`npm run seed` creates the ten system categories and a demo account with roughly six months of realistic Indian financial history, generated by a **seeded PRNG so the data is identical on every seed**:

- Monthly salary credits, rent, utilities and recurring bills
- UPI food-delivery, groceries, transport, shopping and entertainment spending
- Investment contributions and occasional health/education expenses
- Category budgets in the "ok", "approaching" and "exceeded" states so every UI state is demonstrable
- A deliberate spending outlier so anomaly detection has something real to catch
- A saved dashboard layout

Demo rows are tagged `isDemo: true` and the account is badged **Demo** in the UI. Re-seeding is idempotent — it resets the demo user's financial data without touching real accounts.

---

## Suggested demo flow

1. **Login** with the demo account (one click)
2. **Dashboard** — health score ring, animated summary cards, spending chart
3. **Edit Dashboard** — drag a widget, hide one, resize, then reset
4. **Add a transaction** — type "Swiggy dinner" and watch the AI suggest 🍔 Food
5. **Analytics** — the new transaction is reflected immediately
6. **Budgets** — approaching and exceeded warnings with exact overspend
7. **Insights** — health factors, recommendations, anomaly alerts
8. **Ask My Money** — "Why did my expenses increase this month?"
9. **Forecast** — 30-day projection with its confidence band
10. **Settings** — toggle light mode, change currency

---

## Screenshots

*Add screenshots here after your first run.*

| View | Screenshot |
|---|---|
| Landing page | `docs/screenshots/landing.png` |
| Dashboard | `docs/screenshots/dashboard.png` |
| Dashboard (edit mode) | `docs/screenshots/dashboard-edit.png` |
| Transactions | `docs/screenshots/transactions.png` |
| Analytics | `docs/screenshots/analytics.png` |
| Budgets | `docs/screenshots/budgets.png` |
| AI Insights | `docs/screenshots/insights.png` |
| Ask My Money | `docs/screenshots/ask-my-money.png` |
| Forecast | `docs/screenshots/forecast.png` |
| Mobile | `docs/screenshots/mobile.png` |

---

## Project structure

```
FinPilot-AI/
├── client/                     React + TypeScript + Vite frontend
│   └── src/
│       ├── components/         ui · shared · charts · dashboard · layout · transactions
│       ├── context/            Auth · Theme · Toast providers
│       ├── hooks/              useAsync · useMediaQuery
│       ├── lib/                api client · utils · nav · demo constants
│       ├── pages/              12 routed pages (incl. auth/)
│       └── types/              shared DTO definitions
├── server/                     Express + TypeScript API
│   ├── prisma/                 schema.prisma · seed.ts
│   ├── scripts/                ensure-env · use-db (SQLite ⇄ Postgres)
│   └── src/
│       ├── ai/                 provider · grounded chat · categorization
│       ├── config/             env loading + validation
│       ├── middleware/         auth · AI rate limit · errors
│       ├── routes/             10 REST routers
│       ├── services/           deterministic finance engine
│       ├── types/              DTOs · Express augmentation
│       └── utils/              money · validation · jwt · password · errors
├── docs/                       BUILD_CHALLENGES.md · SUBMISSION.md
├── docker-compose.yml          optional PostgreSQL
└── package.json                npm workspaces root
```

---

## Future scope

- **Bank & UPI aggregation** via an account-aggregator API to remove manual entry
- **Receipt OCR** so a photo becomes a categorized transaction
- **Recurring-transaction detection** to auto-identify subscriptions and predict fixed costs
- **Goal tracking** — target-based savings plans with progress projections
- **Richer forecasting** — seasonality-aware models (SARIMA / Prophet), backtested and reported with honest error bands
- **Multi-currency** with live FX conversion
- **Shared/family accounts** with role-based permissions
- **Push & email digests** for budget and anomaly alerts
- **Data export** to CSV/PDF, and an offline-capable PWA
- **Automated test suite** — Vitest unit tests and Playwright end-to-end coverage in CI

---

## License

MIT — built as a portfolio / hackathon project.

<div align="center">

**FinPilot AI** · Turn your money data into smarter financial decisions.

</div>
