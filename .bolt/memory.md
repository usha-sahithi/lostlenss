# Project memory

## Product intent & audience

- **LOSTLENS**: lost-and-found web app where users report lost/found items, an explainable matching engine proposes matches, and ownership is verified before recovery.
- Tagline: "See the match. Find what's lost."
- Audience: general public (claimants, finders) plus moderators/admins; hackathon deliverable requiring public GitHub repo and Google Cloud Run deployment.
- Core journey: report → match detection → private ownership verification → human confirmation → recovery coordination → recovered. AI never auto-declares items recovered.

## Brand personality & voice

- Professional, trustworthy, transparent — honest about system state (matches labelled "rule-based" when no Gemini key; no fake success claims).
- Helpful and reassuring tone for users in the stressful situation of lost belongings; private data handled discreetly.

## Visual design & UX direction

- Light-blue theme; beautiful, non-cookie-cutter, production-worthy (per `.bolt/prompt`).
- Animated hero (scanning/matching illustration) and animated score rings on match cards.
- Recovery timeline: horizontal on desktop, vertical on mobile; shows timestamps and next required action.
- Responsive: collapsible sidebar, stacked cards, touch-friendly controls, no horizontal overflow.
- Item cards: photo, name, category, general location, date, Lost/Found label, View Details — never private identifying info.
- Full states everywhere: loading, empty, error, form validation with clear error messages; unconfigured services show setup requirements instead of fake data; proper 404 page.

## Decisions, constraints & rationale

- Stack: Vite + React + TypeScript + Tailwind + lucide-react + `@/` path alias (per `.bolt/prompt`).
- **Supabase Postgres** replaces a separate Express backend; server logic as Supabase Edge Functions (e.g., `agents-run`).
- Schema: users, items, matches, verifications, notifications, recoveries, agent_logs — all with row-level security; matching weights category 35 / colour 30 / brand 20 / location-date 15 (approx.), with score breakdowns and explanations stored.
- Auth: real Supabase auth with protected dashboard routes; role-based access (claimant/finder/admin) enforced server-side; three demo accounts (password `lostlens-demo1`).
- Demo data clearly labelled: blue backpack pair, black wallet pair, white earbuds pair (spec said "wireless"), one live 86% demo match.
- Security: never expose private characteristics, verification answers, or credentials; rate limiting, server-side validation, safe image uploads (Supabase Storage).
- Blank-screen prevention (spec §18, user's past Vercel incident): React error boundary with fallback UI, guard for missing root element, safe handling of missing Supabase env vars. Fixed real bug: dashboard sub-routes (matches/notifications/etc.) were in a duplicate route block bypassing the dashboard layout.
- Cloud Run stage (spec §19) now done: production `server.mjs` serving build on `0.0.0.0:$PORT` with SPA history fallback; two-stage `Dockerfile`, `.dockerignore`, `.env.example`, `DEPLOYMENT.md` (existing README kept untouched). Docker build untested locally (no Docker daemon) — documented-but-untested.
- Preserve completed functionality across stages; never silently swap real integrations for fake data; never claim tests/deployments passed unless verified (build, typecheck, and production-server smoke test verified this round).

## Open questions & assumptions

- Docker/Cloud Run pipeline untested — must run a real deploy before claiming deployment complete.
- Gemini integration: image analysis works when key configured (add as Supabase secret); otherwise deterministic fallback — confirm expected behaviour for judging/demo.
- Outstanding: GitHub repo setup (public, one branch, <10 MB, `.env.example`, README, URL ending `.git`); end-to-end click-through of full demo workflow (keys pair matching); minor polish (page-code cleanup, chunk-size warning, wiring sidebar "Potential Matches" into verification page).
- Demo naming: spec says "wireless earbuds" vs implemented "white earbuds" — one-line fix if user wants.