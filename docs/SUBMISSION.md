# Build Challenges & Technical Obstacles — Submission Summary

*Concise version for the hackathon submission form (~240 words). The full write-up is in `docs/BUILD_CHALLENGES.md`.*

---

**AI integration.** *Challenge:* a language model has no access to a user's finances, so it returns generic answers or invents figures. *Solution:* a backend service assembles a compact, factual snapshot of the authenticated user's transactions, budgets, anomalies and health score, and injects it as grounded context — so answers cite the user's real numbers.

**Data reliability.** *Challenge:* models make arithmetic errors, which is unacceptable in a finance product. *Solution:* a strict boundary — the service layer computes every figure deterministically and the AI only explains it. A deterministic fallback composes answers from those same computed values whenever no AI key is set or the provider fails, so the feature never dies.

**Financial data security.** *Challenge:* no user may reach another's data. *Solution:* bcrypt hashing, JWT middleware on every protected router, `userId`-scoped Prisma queries, and ownership verification before each mutation to prevent IDOR.

**Real-time analytics.** *Challenge:* budgets, charts and health scores are derived values that must stay synchronized after every transaction change. *Solution:* a centralized abortable fetch hook, plus mutation endpoints that recompute and return fresh state, keeping the server the single source of truth.

**Forecasting.** *Challenge:* projecting cash flow without implying false precision. *Solution:* a transparent average-daily-net projection with a ±1σ band scaled by √t, honest confidence tiers, and the method disclosed in the UI.

**Interactive dashboard.** *Challenge:* draggable widgets can desync from the real widget set. *Solution:* dnd-kit sortable widgets with per-user persisted layouts, reconciled server-side against a canonical registry, plus one-click reset.
