# Deployment Guide

## Overview

LOSTLENS deploys as a **single container** on Google Cloud Run:

- The React app is built to static files (Vite) and served by a tiny Node server (`server.mjs`)
  that listens on `0.0.0.0:$PORT` (Cloud Run injects `PORT`, default 8080) with SPA history
  fallback so routes work after a browser refresh.
- Authentication, PostgreSQL database and image storage are provided by the Supabase project
  (external to the container), so data survives container restarts and new deployments.
- AI matching runs in a Supabase Edge Function (`agents-run`); the optional `GEMINI_API_KEY`
  lives only as a Supabase secret and is never bundled into the frontend.

## Environment variables

### Frontend (build-time, public by design)

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase public anon key (safe to expose; access is controlled by Row Level Security) |

### Server-side only (secrets)

| Variable | Where | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Supabase Edge Function secret | Optional. Enables Gemini image understanding + semantic analysis in the matching engine. Without it, the deterministic rule-based engine is used and results are labelled "rule-based". |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Edge Function secret | Auto-configured; used by `agents-run` for cross-user workflow writes. Never exposed to the browser. |

## Local production test

```bash
npm install
npm run build
PORT=8080 node server.mjs
# open http://localhost:8080 — routes like /explore should work after a refresh
```

## Docker

```bash
docker build \
  --build-arg VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY \
  -t lostlens .

docker run -p 8080:8080 -e PORT=8080 lostlens
```

Note: `VITE_*` variables are read at build time (Vite), not runtime — that's why they're passed
as build args. The anon key is public by design; database access is protected by RLS policies.

## Google Cloud Run

Prerequisites: the [gcloud CLI](https://cloud.google.com/sdk/docs/install), a GCP project with
Cloud Run and Artifact Registry enabled, and your Supabase project credentials.

```bash
# 1. Build and submit the image (Cloud Build or local + push)
gcloud run deploy lostlens \
  --source . \
  --region europe-west1 \
  --allow-unauthenticated \
  --set-env-vars "VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co" \
  --set-env-vars "VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY"
```

With `--source .`, Cloud Build uses the Dockerfile automatically. If you prefer a prebuilt image:

```bash
docker build --build-arg VITE_SUPABASE_URL=... --build-arg VITE_SUPABASE_ANON_KEY=... -t us-docker.pkg.dev/PROJECT/repo/lostlens:v1 .
docker push us-docker.pkg.dev/PROJECT/repo/lostlens:v1
gcloud run deploy lostlens --image us-docker.pkg.dev/PROJECT/repo/lostlens:v1 --region europe-west1 --allow-unauthenticated
```

After deployment, `gcloud run services describe lostlens --region europe-west1` prints the public
URL. Do not claim the deployment works until you've loaded the site and submitted a test report.

## GitHub

Recommended settings for the hackathon submission:

- Public repository, single branch (`main`).
- `.gitignore` already excludes `node_modules/`, `dist/` and `.env*`.
- `.env.example` documents required variables with placeholders — never commit real keys.
- Repository URL should end with `.git`, e.g. `https://github.com/usha-sahithi/LOSTLENS.git`.

## Health check

`server.mjs` serves `200` for `/` — use that path as the Cloud Run health/liveness probe.
