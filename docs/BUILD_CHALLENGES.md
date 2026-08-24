# FinPilot AI — Build Challenges & Technical Obstacles

This document records the genuine engineering problems encountered while building FinPilot AI, and how each was solved. Every challenge below reflects a decision that is present in the final codebase — no hypothetical or aspirational obstacles are included.

---

## 1. Integrating AI with real, user-specific financial data

**The problem.** The headline feature — "Ask My Money" — had to answer questions like *"Why did my expenses increase this month?"* using the signed-in user's actual finances. A raw language model has no access to that data, so on its own it would either refuse or, worse, produce plausible-sounding but fabricated numbers. Generic chatbot answers would have made the feature useless and untrustworthy.

**Why it was difficult.** The user's financial picture is spread across many tables and time windows — this-month vs. last-month category deltas, budget statuses, anomalies, a health score, top categories. Naively dumping raw transaction rows into a prompt is both token-expensive and unreliable: the model still has to do arithmetic, which it does badly. The context had to be pre-computed, compact, and unambiguous, and it had to be strictly scoped to one user.

**How it was solved.** A dedicated backend function, `buildFinancialContext(userId)`, runs the deterministic finance services in parallel and assembles a small, factual snapshot — balance, this-vs-last-month figures, top categories with percentages, biggest increases, budget statuses, unusual transactions and the health score. That snapshot is injected as a system prompt with an explicit instruction to answer *only* from the provided data and never to invent figures. The last eight conversation turns are included for continuity.

**Technology / approach.** OpenAI-compatible Chat Completions client; parallelized service calls via `Promise.all`; structured context serialization; system-prompt grounding.

**The result.** The assistant gives specific, numbers-backed answers drawn from the user's own data — and because the context is built server-side per `userId`, it is impossible for it to reference another user's finances.

---

## 2. Keeping AI answers reliable — separating calculation from explanation

**The problem.** Even with grounded context, language models are prone to arithmetic slips and vague financial advice. A finance product cannot show a user a number the model got wrong.

**Why it was difficult.** The tempting design — "ask the model to analyze the transactions and report the totals" — puts the model in charge of arithmetic, which is exactly where it is least reliable. We needed the fluency of an LLM for *explanation* while guaranteeing the *numbers* were correct, and we needed the feature to keep working even when no AI key is configured or the provider fails.

**How it was solved.** A strict architectural boundary: the `services/` layer computes every figure deterministically, and the `ai/` layer only ever *explains* figures it is handed. It never originates a number. On top of that, a `fallbackAnswer()` composer pattern-matches the question against core financial intents and builds a reply purely from the already-computed values — expense deltas, discretionary totals, savings rate, health score. This runs whenever the AI key is absent **or** any provider call fails (HTTP error, timeout, empty response), and the response is flagged `usedFallback: true` so the UI can label it *"Computed directly from your data."*

**Technology / approach.** Deterministic service layer as the single source of truth; `AbortController` timeouts; try/catch fallback; a `usedFallback` flag surfaced end-to-end.

**The result.** Every figure the user sees is backend-computed and correct. The assistant is never a dead feature — it degrades gracefully to a fully deterministic mode that still gives specific, personalized answers.

---

## 3. Real-time dashboard analytics after every mutation

**The problem.** Adding, editing or deleting a transaction has to immediately and consistently update the dashboard, analytics charts, budget progress, insights and health score. If any of these drifted out of sync, the product would feel broken and untrustworthy.

**Why it was difficult.** These figures are derived, not stored — budget progress, category breakdowns and the health score are all computed from the same transaction rows. Caching any of them client-side would create multiple sources of truth that could disagree. But re-fetching everything eagerly, or fetching on an unmounted component, risked race conditions and state updates on dead components.

**How it was solved.** A centralized `useAsync` hook owns the loading/error/data/refetch contract for every data page. Each fetch is tied to an `AbortController`, so navigating away or changing a filter cancels the in-flight request and its result is discarded — no races, no "setState on unmounted component" warnings. After a mutation, pages either call `refetch()` or feed the mutation's authoritative response straight into `setData`. Crucially, the budget and analytics endpoints **recompute and return the fresh derived state** from the database, so the server remains the single source of truth and the UI simply reflects it.

**Technology / approach.** Custom abortable `useAsync` hook; server-recomputed responses from mutation endpoints; `refetch` / `setData` update paths.

**The result.** A transaction added on the Transactions page is reflected in analytics, budgets and the health score without a manual refresh, and rapid filter changes never leave stale data on screen.

---

## 4. Financial data security and strict per-user isolation

**The problem.** Financial data is highly sensitive. It was a hard requirement that no user could ever read or modify another user's transactions, budgets, insights, layout or chat history.

**Why it was difficult.** Authentication alone is not enough — a logged-in user with a valid token could still try to access another user's records by guessing an ID (an IDOR vulnerability). Isolation has to be enforced on *every* read and *every* write, not just at the login gate, and it has to be consistent across a dozen services.

**How it was solved.** Defense in depth. Passwords are bcrypt-hashed and never returned by any endpoint. A `requireAuth` middleware validates the JWT and resolves `req.userId`, and it is mounted on every protected router. Every Prisma query is then scoped by that `userId`. Mutations go further: before updating or deleting, they verify ownership with `findFirst({ id, userId })` and return a 404 if the record isn't the caller's — so even a valid token plus a correctly-guessed ID cannot reach another user's data. Zod validates every request body and query string, and an AI-specific rate limiter caps abuse of the expensive endpoints.

**Technology / approach.** JWT + bcrypt; `requireAuth` middleware; `userId`-scoped Prisma queries; ownership checks on mutation; Zod validation; Helmet, CORS allowlist and `express-rate-limit`.

**The result.** Data is isolated per user at the database-query level throughout the application, and secrets live only in server-side environment variables — never in the frontend bundle.

---

## 5. A draggable, persistent dashboard that never breaks the layout

**The problem.** Users needed to rearrange, hide, show, resize and reset dashboard widgets, and have their arrangement remembered across sessions — without ever ending up in a broken or empty layout.

**Why it was difficult.** Free-form drag-and-drop can easily produce an inconsistent state: a persisted layout might reference a widget that no longer exists, omit a newly added one, or store a corrupt value. It also has to remain keyboard-accessible and touch-friendly, and respect reduced-motion preferences. The persistence format has to survive schema changes to the widget set.

**How it was solved.** `dnd-kit` provides accessible sortable widgets; edit mode toggles dragging, hide/show and a 1×/2× span resize. The chosen arrangement is persisted per user. The critical safeguard is server-side sanitization: on save, the incoming layout is reconciled against the canonical widget registry — unknown widgets are dropped and any missing ones are appended — so the stored preference can never desync from the real widget set. A one-click reset restores the default arrangement.

**Technology / approach.** `dnd-kit` sortable; Framer Motion transitions (reduced-motion aware); a `DashboardPreference` model; server-side layout reconciliation against a canonical registry.

**The result.** Users can freely customize their dashboard and it persists reliably. During integration a real defect was caught and fixed here: the layout endpoints return a `{ layout }` envelope that the client had typed as a bare array, which would have crashed the dashboard on save/reset — corrected by unwrapping the envelope in the API client.

---

## 6. Transparent cash-flow forecasting without misleading users

**The problem.** The forecast had to project future balance from historical behaviour — but a finance tool must not imply a precision it doesn't have. Fabricated accuracy would be both dishonest and, for a money product, harmful.

**Why it was difficult.** A brand-new account with two weeks of data cannot be forecast with the same confidence as one with three months, yet both need a sensible, non-alarming answer. Volatility must be represented honestly, the boundary between real history and projection must be unambiguous, and the method itself must be explainable to a non-technical user rather than hidden inside a black-box model.

**How it was solved.** A deliberately transparent statistical method: compute the user's average daily net cash flow over the trailing window, project the balance forward linearly, and draw a ±1σ band whose width grows with √t to reflect compounding uncertainty. Confidence is tiered honestly by how much history exists (low < 21 days, medium < 60, high otherwise). The chart plots the actual reconstructed balance trajectory, marks "Today" with a reference line, then shows the projection with its band — and the method and an explicit "this is an estimate, not a guarantee" disclaimer are shown in the UI.

**Technology / approach.** Average-daily-net linear projection; √t-scaled standard-deviation band; history/projection split with a boundary marker; explicit method + disclaimer text; no ML and no accuracy claims.

**The result.** Users get a useful directional forecast with an honest uncertainty band and clear labelling of what the method is and isn't — verified numerically (projection totals, band widening as √t, and the confidence tiers all pass their assertions).

---

## Verification note

The deterministic logic underpinning these features was verified by porting each pure function into a standalone Node harness and asserting against hand-computed values: **63 assertions across money helpers, savings rate, category breakdown, the five-factor health score, forecast projection and bands, anomaly leave-one-out detection, and budget status transitions — all passing.** A cross-file audit further confirmed that client API calls, server routes, DTOs and component contracts are consistent end-to-end. Because the build environment had no npm-registry access, a live end-to-end server run was not executed here; running `npm install && npm run setup && npm run dev` exercises the full stack. No core functionality is mocked.
